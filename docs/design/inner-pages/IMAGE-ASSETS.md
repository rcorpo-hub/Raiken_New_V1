# Website editorial images

Created on 30 November 2026 with the built-in image generation tool. These are AI-generated contextual illustrations, not photographs of Raikan staff, clients, offices or a particular client property. Actual team names, roles and office addresses have not been changed. Each main page has its own imagery. The homepage now includes a removable photo section below the existing service area; its existing hero markup, shared header/footer and the two colour palettes are unchanged.

The eight project assets are self-hosted under `public/images/editorial/`. Original generated PNGs remain in the local Codex generated-images folder; only their WebP conversions are needed by the website. Pillow was used for RGB conversion and WebP encoding at quality 82, with no image edits or resizing. Images are 1536 × 1024 pixels except the 1672 × 941 homepage interior. Responsive cropping is handled by CSS and Next.js Image. The files total 1,260,990 bytes; individual pages load only their own images.

| Asset | Size | Placement |
| --- | --- | --- |
| `public/images/editorial/conversation.webp` | 147,648 bytes | Our people introduction only |
| `public/images/editorial/taxation.webp` | 134,222 bytes | Taxation Information card and its matching guide |
| `public/images/editorial/conveyancing.webp` | 311,998 bytes | Conveyancing Information card and its matching guide |
| `public/images/editorial/contact.webp` | 131,970 bytes | Contact phone card only |
| `public/images/editorial/news-advice.webp` | 110,196 bytes | Conveyancer-role article and its News thumbnail; general News fallback |
| `public/images/editorial/news-property.webp` | 119,140 bytes | Property News article thumbnails and their reading pages |
| `public/images/editorial/news-business.webp` | 109,824 bytes | Taxation News thumbnails and their reading pages |
| `public/images/editorial/home-studio.webp` | 195,992 bytes | Homepage photo experiment only |

News has its own image family, separate from Information, Contact and Our people. An article and its thumbnail intentionally retain the same cover. No new image-upload or CMS fields were introduced. The existing article wording, dates, publishing and form submission code were not changed.

`EditorialImage.tsx` supplies descriptive alternative text, intrinsic layout through aspect-ratio containers, responsive `sizes`, and Next.js optimization. Consultation images in the page introductions are preloaded. The topic-card row and leading News/article/guide photos use eager loading because they can appear in the initial desktop viewport; subsequent News cards keep lazy loading. Photographs retain their natural colours in both themes, while existing page accents follow the selected palette.

## Removing the homepage experiment

The trial is the `HomeImageStory` component and its scoped `home-image-story.css`. Remove its import and `<HomeImageStory/>` render from `src/app/(public)/page.tsx` to remove just the new section. The existing headline, service folders, enquiry section and decoration markup have not been edited. A local pre-experiment homepage copy is retained in the ignored `.diagnostics/distinct-imagery/home-before-image-experiment.tsx` for comparison.

## Final generation prompts

### contact

Use case: photorealistic-natural. Create ONE refined editorial photograph for the Contact page of an Australian accounting and conveyancing firm. Landscape 3:2. A sculptural unbranded ivory landline telephone with handset resting correctly on its cradle, on a pale stone side table beside a soft linen chair. A small clear vase with a few delicate native flowers, soft out-of-focus window and warm neutral wall behind. Close, quiet composition; telephone is the distinct central subject, fully visible with generous edge room for responsive cropping. Natural morning window light and gentle botanical shadows. Ivory, warm stone, muted sage, no saturated accents. Tactile materials, realistic perspective, architectural editorial photography. No people, readable text, logos, watermark, phone numbers, screens or signage. This is a generic illustrative interior, not an actual office. Output only the finished photograph.

### home

Use case: photorealistic-natural. Create ONE beautiful wide editorial interior photograph for an Australian accounting and conveyancing website homepage. Wide landscape composition, 16:9 framing preferred. A serene light-filled Australian creative small-business studio viewed from across the room, full-height windows looking onto a softly blurred leafy courtyard, an oval pale oak communal table, two sculptural timber chairs, a closed notebook, one closed unbranded slim laptop and a small ceramic vase. Warm ivory walls, natural linen, muted sage plant, a little sunlight across the floor. Human-scale, welcoming and real, architectural magazine quality, not an empty corporate boardroom or a luxury resort. The room and windows are the subject, not a close-up of stationery. Balanced composition, soft depth, no excessively wide distortion. No people, logos, readable text, brand names, watermark, financial charts or screens. It is a generic illustrative space and must not claim to depict the firm's actual premises. Output only the photograph.

### news-advice

Use case: photorealistic-natural. One finished editorial photograph for a website news article about the role of conveyancers and careful document review. Landscape 3:2. A distinctive close oblique side view of a cream document folder partly open on a pale warm stone desk, a single dark fountain pen lying diagonally, thin tortoiseshell reading glasses and one brass paper clip on blank layered sheets. No calculator, notebook, coffee, telephone, people or house. Strong yet gentle directional window light, long soft shadows, restrained ivory, muted brown and charcoal palette. Beautiful tactile paper detail, intimate macro editorial composition with the glasses and pen in focus and softly blurred background. Keep central objects well inside the frame for card cropping. Blank paper, absolutely no readable words, labels, signatures, numbers, personal information, logos or watermark. Realistic understated photograph, not a flat illustration. Output only the photograph.

### news-property

Use case: photorealistic-natural. One finished editorial photograph for an Australian website article about preparing to sell a home. Landscape 3:2. Two simple silver house keys on an unbranded natural leather keyring resting on a pale timber porch ledge in the foreground. A softly blurred, inviting Australian weatherboard entrance and partly open timber front door behind, native garden at one edge. The keys are clearly the subject, a small tangible moment of moving to the next chapter. Not a wide full-house architectural shot. Natural soft morning sunlight, pale timber, warm ivory, soft sage, photographic depth and texture. Quiet, elegant architecture/lifestyle editorial photography. No hands or people, real estate signs, readable numbers, text, logo or watermark. Keep the keys near centre with room at the edges for responsive crop. This is a generic illustrative property scene. Output only the finished photograph.

### news-business

Use case: photorealistic-natural. One finished editorial photograph for the taxation and business news section of an Australian accounting website. Landscape 3:2. A beautiful small independent Australian shop counter, in a natural close side view: one pair of adult hands wrapping a plain unbranded parcel in brown kraft paper, a few neatly folded linen items, an unbranded small closed payment terminal at the far edge, softly blurred timber shelves behind. Only hands and forearms, no face or torso. Capture the tangible everyday work of running a small business, not an office desk and not a calculator or paperwork arrangement. Soft window light, warm ivory and timber, muted sage, subtle photographic grain. Calm authentic editorial photography, honest imperfect material details, careful realistic hand anatomy. Main parcel and hands near centre with space around for cropping. No readable writing, tax figures, signs, shop name, logos, labels, watermark or money. Generic illustrative small-business scene. Output only the photograph.


### Conversation

Create one finished editorial photograph for the inner pages of Raikan Corporation, an Australian accounting and conveyancing website. Use case: photorealistic-natural. Asset type: landscape website photograph, 3:2 aspect ratio. Subject: a warm, candid close-up of a thoughtful consultation, only two adults' natural hands and forearms visible, one in cream linen and one in a pale blue shirt, discussing a blank cream document beside a closed notebook and a simple drinking glass at a light oak desk. No faces or bodies above the elbows. Composition: overhead angled crop, natural imperfect arrangement, hands and paper in the centre-right, enough breathing room at edges for responsive cropping. Refined real-world editorial photography, not a staged handshake or corporate stock photo. Soft Australian morning window light, delicate shadows, ivory, pale oak, muted sage and slate, subtle grain. A small eucalyptus sprig at the corner, restrained details. No visible branding, readable text, numbers, charts, screens, logos or watermarks. High realism, elegant and approachable, no artificial orange or purple objects. Output only the photograph.

### Taxation

Create one finished 3:2 landscape editorial photograph for an Australian accounting website's taxation information library. Use case: photorealistic-natural. Subject: a beautifully simple real accounting workspace seen from a high three-quarter angle: an unbranded matte off-white calculator with normal small grey keys and blank unlit screen, a few neatly stacked plain cream receipts without printed text, open blank notebook, one dark pen, a small muted sage document folder, on light oak. A pale ceramic cup at one edge. Restrained candid still-life, not stock business charts and not a computer scene. Natural Australian morning window light from upper left, soft shadows across tactile paper, ivory, pale oak, muted sage, warm neutral colour palette, subtle photographic grain. Objects in middle with clear edges for responsive cropping. 50mm editorial lens, depth and texture. No people, readable text, logos, watermark, currency, tax percentages, charts or computer screens. This is a contextual illustrative photo, avoid paperwork with any personal information. Output only the photograph.

### Conveyancing

Create one finished 3:2 landscape editorial photograph for an Australian conveyancing website's property information pages. Use case: photorealistic-natural. Subject: a quiet inviting modest contemporary Australian single-storey home entrance, viewed from the path toward an off-white rendered wall and light timber door. Soft sandy paving, small native garden with muted sage plants, eucalyptus shadows across the facade. Natural early morning sunlight, gentle long shadows, honest tactile real materials, warm ivory/light oak/soft neutral greens and a pale sky. A refined architecture magazine photograph, restrained and human in scale, not a luxury real-estate advertisement or resort. Central timber door and front path readable even in a small card; leave space at edges for responsive cropping. No people, cars, house numbers, signs, branding, text, keys, icons, watermarks or dramatic sky. This is generic illustrative property architecture and should not resemble a specific famous building. Output only the photograph.
