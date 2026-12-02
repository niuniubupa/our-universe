export async function photoError(error: unknown, action: string): Promise<string> {
  const label = ({ upload: '申请上传', finalize: '确认已上传照片', read: '读取照片' } as Record<string,string>)[action] || '照片请求'
  const response = error && typeof error === 'object' && 'context' in error ? error.context : null
  if (response instanceof Response) {
    let detail = ''
    try {
      const body = await response.clone().json()
      // Only surface our known error field, never echo response headers or URLs.
      if (typeof body.error === 'string') detail = body.error.slice(0,300)
    } catch { /* gateway errors may not contain JSON */ }
    const fallback = response.status === 401 ? '登录已过期或云端 JWT 配置不匹配，请重新登录并检查函数部署配置' : response.status === 404 ? '未找到 photo-access 函数，请确认已部署到当前项目' : '请查看 Supabase 中 photo-access 的调用日志'
    return `${label}失败（HTTP ${response.status}）：${detail || fallback}`
  }
  return `${label}失败：无法连接照片接口，请检查网络及函数的 ALLOWED_ORIGINS 来源配置`
}
