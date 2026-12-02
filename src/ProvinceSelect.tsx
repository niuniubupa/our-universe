import { PROVINCES } from './provinces'

export function ProvinceSelect({value,onChange,disabled,defaultValue}:{value?:string;onChange?:(value:string)=>void;disabled?:boolean;defaultValue?:string}){
 return <label>拍摄省份（可选）<select name="province_code" value={value} defaultValue={defaultValue} disabled={disabled} onChange={event=>onChange?.(event.target.value)}><option value="">暂不填写</option>{PROVINCES.map(province=><option value={province.code} key={province.code}>{province.name}</option>)}</select></label>
}
