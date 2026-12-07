// Reads the existing private .env. Never sends messages or prints credentials.
import {readFile,writeFile} from 'node:fs/promises';
import {parseEnv} from 'node:util';
import {formMailConfig} from '../src/lib/workspace/mail-config.mjs';
import {prepareFormMailActivation} from './lib/form-mail-setup.mjs';

const file=new URL('../.env',import.meta.url);
try {
  const text=await readFile(file,'utf8');
  const config=formMailConfig(parseEnv(text));
  if(!process.argv.includes('--activate')){
    console.log('Conveyancing office recipients: admin@rcorpo.com, admin1@rcorpo.com, admin2@rcorpo.com.');
    console.log('Other form office recipients: r@rcorpo.com, office@rcorpo.com.');
    if(config.missing.length)console.log('Pending private entries: '+config.missing.join(', ')+'.');
    for(const problem of config.problems)console.log(problem);
    console.log(config.enabled?'Email configuration is enabled; inbox delivery still requires an approved test.':config.ready?'Sender fields are complete. Run with --activate to verify SMTP and enable new notifications.':'Background setup is ready; sender credentials are still required.');
    console.log('Check only: no connections, emails or settings changes.');
  }else{
    const {default:nodemailer}=await import('nodemailer');
    const next=await prepareFormMailActivation(text,options=>nodemailer.createTransport(options));
    if(await readFile(file,'utf8')!==text)throw new Error('The private env changed during verification. Retry after saving your edits.');
    await writeFile(file,next,'utf8');
    console.log('SMTP connection/authentication verified. New form notification sending enabled; no email was sent.');
    console.log('Restart the local site. Hosted deployment needs the same private sender settings, MAIL_TRANSPORT=smtp and CONVEYANCING_TEST_MODE=false.');
    console.log('Previous captured notifications and personal test cases will not be replayed.');
  }
}catch(error){
  const message=error instanceof Error?error.message:'';
  console.error(message.startsWith('Sender setup incomplete.')||message.startsWith('SMTP connection/authentication failed.')||message.startsWith('The private env changed')?message:'Email setup could not be checked. Verify the private .env exists; credentials were not displayed.');
  process.exitCode=1;
}
