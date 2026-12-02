# 用 QQ 邮箱接收小宇宙提醒

代码已实现邮箱偏好、通知队列和发信函数，但没有授权码时不能发信。定时任务也需要完成本指南后启用。不要把邮箱密码、SMTP 授权码或定时任务密钥发到聊天或 GitHub。

## 1. 准备发信 QQ 邮箱

选择你自己持有的一个 QQ 邮箱作为系统发件人；它可以同时也是你的收件邮箱。另一人不需要提供邮箱授权码，只需使用已验证的登录邮箱接收。

登录 QQ 邮箱网页版，在设置中找到 POP3 / IMAP / SMTP 服务，按界面要求开启 SMTP 并生成授权码。立即保存到自己的密码管理器。授权码不是 QQ 登录密码。

## 2. 填入 Supabase Secrets

项目 `clbmvqhojjuqlkezxrtv` → Edge Functions → Secrets，添加：

| 名称 | 值 |
|---|---|
| `SMTP_USER` | 你选定的发信 QQ 邮箱完整地址 |
| `SMTP_PASSWORD` | 该邮箱的 SMTP 授权码 |
| `APP_SITE_URL` | `https://niuniubupa.github.io/our-universe/` |
| `MAIL_CRON_SECRET` | 自己生成的 32 位以上随机密钥，下一步也需要同一个值 |

`ALLOWED_ORIGINS` 沿用现有配置，不要改成 `*`。发信函数固定连接 `smtp.qq.com:465` 并启用 TLS。端口不受阻不等于一定投递成功，必须实际测试连接、授权码及邮箱发信限制。

随机密钥可用自己的密码管理器生成，也可以在本机运行下面命令，把结果仅保存到上述 Secrets 和下一步 Vault：

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 3. 主动测试发信

刷新本地网站 → 小家设置 → 邮箱里的小小提醒，点击“向我发送测试邮件”。只会发到当前账号自己的已验证登录邮箱，每 10 分钟最多一次。

检查收件箱与垃圾箱。页面显示成功只代表邮件已交给发信服务，不保证一定进入收件箱；可把发件人加入联系人。

若失败，按提示检查授权码、SMTP 是否开启、QQ 发信限制及云端到 465 端口的连接。不要反复重建 OSS 或数据库，这与照片配置无关。

## 4. 开启后台定时派送

Supabase → Vault → 创建一个 Secret：

- Name：`our_universe_mail_cron`
- Secret：与 Edge Functions 中 `MAIL_CRON_SECRET` 完全相同的随机密钥。

然后在 SQL Editor 执行项目中的 `supabase/setup-mail-scheduler.sql` 全文。它启用每 5 分钟检查一次的后台派送，不依赖你们是否打开网站。不需要创建 Codex 定时任务。

若找不到 Vault，可在 Supabase SQL Editor 中用下面格式创建，执行时自行替换密钥；不要把填好密钥的版本保存到项目或发给别人：

```sql
select vault.create_secret('你自己生成的随机密钥','our_universe_mail_cron');
```

如果已有这个名字的 Vault 记录，编辑现有记录，不重复创建。

之后你们分别在网站中开启自己需要的提醒并保存：

- 悄悄话：同一个五分钟时间段的消息合并，一般在 5～10 分钟后发送，网络及发信重试可能更晚。
- 共享日记：新发布或从私人改为共享时排队；私人日记不会发给对方，派送前再次检查可见性。
- 计划约定：上海时间每天 09:00 后检查，提醒前一天和当天的未完成约定；日期改变或已完成则取消旧提醒。

默认三个开关均关闭。不支持在邮件内直接回复到网站；点链接登录阅读、回复。邮件不包含真实聊天、日记正文或约定标题，只提示有新内容或对应日期。

## 5. 确认结果和关闭

先双方开启提醒，然后发送一条实际想发的悄悄话，等待 5～10 分钟。测试共享日记时确认私人版本不会发出提醒。

SQL Editor 可查看后台任务状态，不需要打开私密正文：

```sql
select kind,state,attempts,created_at,sent_at
from public.notification_outbox order by created_at desc limit 20;
```

`sent` 表示 SMTP 接受，不等于收件箱确认。失败最多尝试三次，间隔约 15 分钟；存在发信成功但回写失败时的重复提醒可能。两天以前的旧任务会取消，避免恢复项目后补发大量旧信。

用户关闭开关后，派送会再次检查并取消未发任务。完全停止定时派送可执行：

```sql
select cron.unschedule('our-universe-mail');
```

免费 Supabase 仍有额度和低活跃暂停规则；这套通知不是用来规避暂停的保活机制，也不承诺微信级即时送达。QQ 邮箱同样有风控与发信限制。

新环境先运行 `006_email_notifications.sql`，再部署 `mail-delivery` 函数；云端 Secret 配好后才运行调度脚本。GitHub Pages 需要发布最新网页源码才能看到设置入口。
