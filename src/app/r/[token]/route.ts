import {NextRequest,NextResponse} from 'next/server';
import {attributionCookie} from '@/lib/conveyancing/attribution';

export async function GET(request:NextRequest,{params}:{params:Promise<{token:string}>}){
 const {token}=await params;
 const response=NextResponse.redirect(new URL('/nc',request.url),303);
 response.headers.set('Cache-Control','private, no-store');
 response.headers.set('Referrer-Policy','no-referrer');
 response.headers.set('X-Robots-Tag','noindex, nofollow');
 // Merely visiting the link never creates a lead, marks it started or converts it.
 if(/^[a-f0-9]{64}$/.test(token))response.cookies.set(attributionCookie,token,{httpOnly:true,secure:request.nextUrl.protocol==='https:',sameSite:'lax',path:'/api/conveyancing',maxAge:60*60*24*30});
 return response;
}
