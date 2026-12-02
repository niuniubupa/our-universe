export const VOICE_LIMIT=8388608;
export function voiceType(value){return typeof value==='string'?value.split(';')[0].trim().toLowerCase():'';}
export function validVoice(type,size,duration){return ['audio/webm','audio/mp4','audio/ogg'].includes(voiceType(type)) && Number.isInteger(size) && size>0 && size<=VOICE_LIMIT && Number.isFinite(duration) && duration>0 && duration<=180;}
export function voiceObjectKey(owner,id){const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;if(!uuid.test(owner)||!uuid.test(id))throw new Error('Invalid voice object');return `couple/${owner}/${id}/voice`;}
