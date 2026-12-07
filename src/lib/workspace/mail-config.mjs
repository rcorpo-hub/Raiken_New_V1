/** Shared pure configuration validation. Callers supply server-side env values. */
/** @param {Record<string, string | undefined>} env */
export function formMailConfig(env) {
  const host=(env.SMTP_HOST||'').trim();
  const user=(env.SMTP_USER||'').trim();
  const pass=env.SMTP_PASS||'';
  const adminFrom=(env.SMTP_FROM||'').trim();
  const clientFrom=(env.CLIENT_MAIL_FROM||'').trim()||adminFrom;
  const port=Number(env.SMTP_PORT||587);
  const mode=(env.MAIL_TRANSPORT||'capture').trim().toLowerCase();
  const testMode=env.CONVEYANCING_TEST_MODE==='true';
  const missing=['SMTP_HOST','SMTP_USER','SMTP_PASS','SMTP_FROM'].filter(name=>!String(env[name]||'').trim());
  const problems=[];
  const address=/^(?:[^<>@\r\n,;]+<[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+>|[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+)$/;
  if(host&&(!/^[a-z\d.-]+$/i.test(host)||host.includes('..')))problems.push('SMTP_HOST must be a hostname without a URL scheme or path.');
  if(!Number.isInteger(port)||port<1||port>65535)problems.push('SMTP_PORT must be a valid port number.');
  for(const [name,value] of [['SMTP_FROM',adminFrom],['CLIENT_MAIL_FROM',clientFrom]])if(value&&!address.test(value))problems.push(name+' must contain one valid sending address.');
  if(!['capture','smtp'].includes(mode))problems.push('MAIL_TRANSPORT must be capture or smtp.');
  const ready=!missing.length&&!problems.length;
  return {host,user,pass,adminFrom,clientFrom,port,mode,testMode,missing,problems,ready,enabled:ready&&mode==='smtp'&&!testMode};
}

export function formMailTransportOptions(config) {
  return {host:config.host,port:config.port,secure:config.port===465,requireTLS:config.port!==465,
    auth:{user:config.user,pass:config.pass},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:30000};
}
