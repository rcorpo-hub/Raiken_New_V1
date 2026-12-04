// Retired callback URL: older envelopes must not trigger status updates.
export function POST(){return Response.json({error:'Callbacks are disabled. Staff record verification results manually.'},{status:410});}
