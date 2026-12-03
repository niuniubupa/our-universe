import type {Member} from './lib'
import './character-avatar.css'

export function CharacterAvatar({member,className=''}:{member?:Member;className?:string}){
 const name=member?.display_name||'小家成员'
 const character=name.includes('大宝')?'girl':name.includes('小宝')?'boy':member?.slot===2?'girl':'boy'
 return <span className={'character-avatar character-avatar-'+character+' '+className} role="img" aria-label={name+'的卡通头像'}><i aria-hidden="true" style={{backgroundImage:`url("${import.meta.env.BASE_URL}assets/romance-stickers.png")`}}/></span>
}
