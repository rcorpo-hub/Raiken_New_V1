-- Client-approved office and team changes. Preserve branch IDs and immutable
-- historical revisions; publish corrected copies rather than rewriting history.
begin;
update public.branches set active=false,address='{}'::jsonb,public_contacts='{}'::jsonb,updated_at=now() where code='PER';

create function private.patch_client_content(document jsonb,content_path text) returns jsonb
language plpgsql set search_path='' as $$
declare members text;
begin
 if document is null or jsonb_typeof(document)<>'object' then return document; end if;
 if content_path='/contact-us' then document:=document-'perthAddress'-'perthPhone'; end if;
 if content_path='/team' and jsonb_typeof(document->'members')='string' then
  select string_agg(case trim(split_part(line,'|',1))
   when 'Kashvi Gurnani' then 'Kashvi Gurnani | Client support'
   when 'Prachi Naik' then 'Prachi Naik | Bookkeeper'
   else line end,E'\n' order by position) into members
  from regexp_split_to_table(document->>'members',E'\n') with ordinality as entry(line,position)
  where trim(split_part(line,'|',1)) not in ('Khushbu Gangwani','Varsha Nayak');
  document:=jsonb_set(document,'{members}',to_jsonb(coalesce(members,'')));
 end if;
 if jsonb_typeof(document->'body')='string' then
  document:=jsonb_set(document,'{body}',to_jsonb(replace(replace(document->>'body','Adelaide, Brisbane, or Perth offices','Adelaide or Brisbane offices'),'Adelaide, Brisbane, and Perth','Adelaide and Brisbane')));
 end if;
 return document;
end $$;

do $$ declare item record; current_blocks jsonb; current_seo jsonb; corrected jsonb; corrected_draft jsonb; published_id uuid; next_revision integer;
begin
 for item in select * from public.content_items where path in ('/team','/contact-us') or path like '/blog/%' for update loop
  current_blocks:=null;current_seo:='{}'::jsonb;published_id:=item.published_revision_id;
  if published_id is not null then select blocks,seo into current_blocks,current_seo from public.content_revisions where id=published_id; end if;
  corrected:=private.patch_client_content(current_blocks,item.path);
  corrected_draft:=private.patch_client_content(item.draft_blocks,item.path);
  if corrected is distinct from current_blocks or corrected_draft is distinct from item.draft_blocks then
   next_revision:=item.revision+1;
   if corrected is distinct from current_blocks and corrected is not null then
    insert into public.content_revisions(content_id,revision,blocks,seo) values(item.id,next_revision,corrected,coalesce(current_seo,'{}'::jsonb)) returning id into published_id;
   end if;
   update public.content_items set published_revision_id=published_id,draft_blocks=corrected_draft,revision=next_revision,updated_at=now() where id=item.id;
  end if;
 end loop;
end $$;
drop function private.patch_client_content(jsonb,text);
commit;
