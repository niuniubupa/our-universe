export type PageItem={id:string;taken_on?:string|null;created_at:string}
export const MEDIA_PAGE_SIZE=24
export function pageCursor(items:readonly PageItem[]){const last=items.at(-1);return {p_before_date:last?.taken_on||null,p_before_created:last?.created_at||null,p_before_id:last?.id||null,p_limit:MEDIA_PAGE_SIZE+1}}
export function mergeMedia<T extends PageItem>(previous:readonly T[],incoming:readonly T[]){const byId=new Map(previous.map(p=>[p.id,p]));for(const p of incoming)byId.set(p.id,p);return [...byId.values()]}
export function decodePage<T>(rows:readonly T[]){return {items:rows.slice(0,MEDIA_PAGE_SIZE),hasMore:rows.length>MEDIA_PAGE_SIZE}}
