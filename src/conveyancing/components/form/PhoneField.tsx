import {ErrorText,LabelText,useFieldValid} from './fields';

type Props={id:string;label:string;phoneNumber:string;onPhoneChange:(value:string)=>void;required?:boolean;hint?:string;error?:string;wide?:boolean};
export function PhoneField({id,label,phoneNumber,onPhoneChange,required,hint,error,wide}:Props){
 const valid=useFieldValid(id,Boolean(phoneNumber.trim()),error);
 const description=[hint&&!error?`${id}-hint`:'',error?`${id}-error`:''].filter(Boolean).join(' ')||undefined;
 return <div className={`rk-field rk-phone-field${wide?' rk-wide':''}${error?' rk-has-error':''}${valid?' rk-valid':''}`}>
  <div className="rk-field-top"><label htmlFor={id}><LabelText label={label} required={required}/></label><ErrorText id={id} error={error}/></div>
  {hint&&!error&&<p id={`${id}-hint`} className="rk-hint">{hint}</p>}
  <div className="rk-phone-group">
   <span className="rk-phone-code-btn" aria-label="Australia country code plus 61"><span aria-hidden="true">AU</span><span>+61</span></span>
   <input id={id} type="tel" inputMode="tel" className="rk-input" value={phoneNumber} placeholder={label} autoComplete="tel-national" maxLength={20} aria-required={required||undefined} aria-invalid={Boolean(error)} aria-describedby={description} onChange={event=>onPhoneChange(event.target.value)}/>
  </div>
 </div>;
}
