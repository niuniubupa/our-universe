export function ossUploadError(status:number,xml:string){
 const code=xml.match(/<Code>\s*([A-Za-z0-9]+)\s*<\/Code>/)?.[1]
 const reason=code==='AccessDenied'?'上传策略或权限不匹配':code==='SignatureDoesNotMatch'?'上传签名不匹配':code==='RequestTimeTooSkewed'?'请求时间校验失败':code==='RequestExpired'?'上传凭证已过期，请重试':'上传请求被拒绝'
 // Report only the public error code, never XML containing keys or signatures.
 return `OSS 上传失败（HTTP ${status}${code?' · '+code:''}）：${reason}`
}
