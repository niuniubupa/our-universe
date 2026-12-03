import type {Photo} from './lib'
export function photoEditChanged(photo:Photo,form:FormData,uploader:boolean,voiceChanged:boolean){
 return voiceChanged||String(form.get('caption')||'').trim()!==(photo.caption||'').trim()
  ||String(form.get('taken_on')||'')!==(photo.taken_on||'')
  ||String(form.get('story')||'').trim()!==(photo.story||'').trim()
  ||String(form.get('province_code')||'')!==(photo.province_code??'320000')
  ||uploader&&(form.get('login_visible')==='on')!==(photo.login_visible!==false)
}
