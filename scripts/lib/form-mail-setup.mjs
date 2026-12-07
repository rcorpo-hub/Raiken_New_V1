import {parseEnv} from 'node:util';
import {formMailConfig,formMailTransportOptions} from '../../src/lib/workspace/mail-config.mjs';

export async function prepareFormMailActivation(text,createTransport) {
  const config=formMailConfig(parseEnv(text));
  if(!config.ready)throw new Error('Sender setup incomplete. '+[config.missing.length?'Fill '+config.missing.join(', ')+'.':'',...config.problems].filter(Boolean).join(' '));
  const transport=await createTransport(formMailTransportOptions(config));
  try {await transport.verify();}
  catch {throw new Error('SMTP connection/authentication failed. Check the private sender settings. No email was sent and no settings were changed.');}
  finally {transport.close();}
  let next=text;
  for(const [name,value] of Object.entries({MAIL_TRANSPORT:'smtp',CONVEYANCING_TEST_MODE:'false'})){
    next=next.replace(new RegExp('^[ \\t]*'+name+'[ \\t]*=.*(?:\\r?\\n|$)','gm'),'');
    next+='\n'+name+'='+value+'\n';
  }
  return next.trimEnd()+'\n';
}
