# 我们的小宇宙

首次部署或忘记 AccessKey 要重新配置时，请从 [完整部署指南：从头开始](完整部署指南-从头开始.md) 阅读。它包含新建 RAM 用户、权限授权、重新生成 AccessKey，以及数据库到网站发布的全部步骤。

手机优先的双人私人空间：照片拍立得墙 / 网格墙 / 全屏放映、共享或私人日记、实时文字聊天、纪念日、共同心愿、设置、软删除和恢复、数据导出。

部署目标：`https://niuniubupa.github.io/our-universe/`。该地址仅为预期地址，完成 GitHub Pages 发布后才可访问。

## 当前状态

代码已经连接你提供的 Supabase 项目标识和 OSS Bucket 名称。公开标识不是管理员密钥。
必须完成下面的数据库、成员、函数和 OSS 配置才能使用真实数据。没有演示登录、前端硬编码密码或公开照片桶。

尚不包含：相册分组、编辑已发表日记、照片评论、语音消息、聊天回复/已读、系统通知、立体画廊、未来信件、年度回忆、自动备份、端到端加密。首期相册显示最近 100 张，聊天显示最近 200 条；导出会分页读取当前账号全部可见数据。

## 1. 初始化数据库

在 Supabase 项目 → SQL Editor 新建查询，粘贴并运行 `supabase/migrations/001_initial.sql` 全部内容。只执行一次；失败时先查看报错，不要反复执行其中片段。

数据库规则：最多两个成员；没有成员身份的登录账号也无法查看内容；私人日记仅作者可读；共享内容双方可读；记录只能由创建者修改/移入回收站；双方均可通过受限函数完成共同心愿。浏览器没有硬删除权限。

## 2. 创建两个登录账号

1. Supabase → Authentication → Users → Add user，创建两个邮箱/密码账号。由你们自己设置独立强密码，确认邮箱或选择自动确认。
2. Authentication 配置中关闭允许新用户注册（Allow new users to sign up）。
3. 复制两个用户的 UUID，运行以下 SQL，把示例值替换为真实 UUID：

```sql
insert into public.members(id, slot, display_name) values
  ('替换为第一个用户UUID', 1, '牛牛'),
  ('替换为第二个用户UUID', 2, '另一半');
```

不要把密码写进 SQL、代码、GitHub 或聊天。网站没有自行注册入口，恢复密码暂由项目持有人在 Supabase 后台处理。请给 GitHub、Supabase、阿里云管理账号开启双重验证。

## 3. 配置 OSS

- Bucket：`our-universe-photos-us`
- 地域：`cn-shanghai`
- 默认访问：保持私有，同时避免通过 Bucket Policy 或单个文件 ACL 开放匿名读取。
- Endpoint：`oss-cn-shanghai.aliyuncs.com`
- 官方文件域名：`https://our-universe-photos-us.oss-cn-shanghai.aliyuncs.com`
- 存储类型：标准存储；代码上传新文件也指定 Standard。
- 新 Bucket 的冗余类型、版本控制状态请在控制台核对，不沿用旧 Bucket 的设置描述；仍需独立备份。
- 当前不使用 CNAME。请使用上述官方域名，不要继续使用旧 Bucket 的自定义域名。

### 跨域规则

OSS 控制台 → 数据安全 / 跨域设置（菜单名称可能变化），新增：

| 设置 | 值 |
|---|---|
| 来源 | `https://niuniubupa.github.io` |
| 方法 | GET、HEAD、POST |
| 允许请求头 | `*` |
| 暴露响应头 | `ETag`、`Content-Length`、`Content-Type` |
| 缓存时间 | 300 秒 |

本地开发时另加 `http://127.0.0.1:5173`，上线后可移除。Origin 不包含 `/our-universe/` 路径。跨域设置不能代替私有权限。

### 创建最小权限 RAM 身份

在阿里云 RAM 创建专用于本应用的身份及访问密钥，不使用主账号密钥。只授权本 Bucket 的 `couple/` 前缀：

```json
{
  "Version": "1",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["oss:GetObject", "oss:PutObject"],
    "Resource": ["acs:oss:*:*:our-universe-photos-us/couple/*"]
  }]
}
```

不要授予 `oss:*`、删除、Bucket 管理、列出其他 Bucket 等权限。访问密钥只填入下一步的函数 Secrets，不放进前端配置或 GitHub。

## 4. 部署安全照片接口

你目前正在这一步，可直接按新版 [照片接口部署指南](部署指南-照片接口.md) 操作。已完成的数据库初始化和成员添加不用重做。

在 Supabase 的 Edge Functions 中部署 `photo-access`。本项目的函数同时引用 `supabase/functions/_shared/oss.mjs`，最可靠方式是使用 Supabase CLI 从项目根目录部署，确保共享文件也上传。

如果你电脑没有 CLI，可以按官方 CLI 安装说明安装；下面命令中的项目编号不是密码：

```text
npx supabase login
npx supabase link --project-ref clbmvqhojjuqlkezxrtv
npx supabase functions deploy photo-access --no-verify-jwt --use-api
```

然后在 Supabase → Edge Functions → Secrets 填入：

| 名称 | 值 |
|---|---|
| `OSS_ACCESS_KEY_ID` | 专用 RAM 身份的 AccessKey ID |
| `OSS_ACCESS_KEY_SECRET` | 对应 Secret，绝不发到聊天或 GitHub |
| `ALLOWED_ORIGINS` | `https://niuniubupa.github.io` |

本地开发时，最后一个值可以是 `https://niuniubupa.github.io,http://127.0.0.1:5173`。不要以 `*` 放开来源。

`verify_jwt=false` 只是关闭平台旧式 JWT 前置检查，以兼容 publishable key；函数内部每次都调用 `auth.getUser()` 真实验证 Bearer token，再检查成员身份，不能删除这些步骤。它不使用 service_role 或管理员密钥，并受调用者的数据权限约束。

上传凭证有效期 2 分钟，限定精确文件路径、MIME、文件大小和 Standard 存储类型；查看链接 5 分钟有效。查看链接短期内仍可被持有者使用，因此不要转发。回收站不会立即撤销已签出的链接。

## 5. 上传 GitHub 并开启 Pages

当前工作目录未能连接 GitHub，仓库内容尚未读取或合并，也没有自动推送。请先检查远程是否有已有文件；如果有，先克隆并合并本项目，不要覆盖远程历史。

将本项目文件上传到你自己的 `niuniubupa/our-universe` 仓库的 `main` 分支根目录，包含 `.github/workflows/deploy.yml`、`package-lock.json`、`src/` 等。不要上传 `node_modules/`、本地 `.env`、OSS 密钥或真实照片。

仓库 → Settings → Pages → Source 选择 **GitHub Actions**。工作流会安装依赖、构建并发布 `dist/`。仓库免费托管通常需公开；公开的是网站代码，真实日记和照片不在仓库中。工作流绿色成功后，在 Pages 设置确认实际网址。

如果仓库名发生变化，修改 `vite.config.ts` 的 `base`。Pages 项目站点避免用需要服务器重写的路由；本项目以页面内切换工作，无需额外 404 重写。

## 本地运行和检查

```text
npm ci
npm run dev
npm run build
npm test
```

默认公开标识已配置；如果要替换，复制 `.env.example` 为 `.env.local`，使用 `VITE_` 前缀。原先你给的 `NEXT_PUBLIC_` 前缀是 Next.js 的，本项目使用 Vite，已作转换。任何 `VITE_` 变量都会进入浏览器，不能填管理密钥。

可在数据库初始化完成、添加真实成员之前，在 SQL Editor 运行 `supabase/tests/permissions.sql`；它在事务中创建临时测试记录，最终回滚，用于验证第三账号隔离、私人日记隔离和禁止伪造作者。不要在测试失败后提交事务；执行 `rollback;`。

## 正式放照片前，必须实际验收

1. 两个账号各自登录，第三个非成员账号不能看到任何数据。
2. A 写私人日记，B 从网页和直接数据请求都读不到；共享日记双方可见。
3. 双方分别上传照片，另一人能看；退出登录无法取得新签名。
4. 相互发送文字消息，断网重连、手机切到后台再回来能补载；失败消息保留在输入框，避免误以为已发出。
5. 移入回收站后从相册消失，自己可恢复；对方不能删除自己的记录。
6. 导出 JSON 并核对，另外在 OSS 下载原图和缩略图到独立位置。
7. 用你们各自的 Wi-Fi 和移动网络测试；GitHub Pages、Supabase 在不同网络下速度不作保证。

## 成本与维护

GitHub Pages 和 Supabase 使用免费档；OSS 的容量、外网流量、请求、取回等可能计费，不能承诺零账单。免费后端有配额和低活跃暂停规则；恢复需要项目持有人处理。本项目没有后台轮询保活机制，也不规避服务商规则。费用提醒不是自动消费上限。

每周或每月手工导出数据、备份 OSS；上传失败可能留下未完成草稿和孤立文件，需要在核对后手工清理。首版没有管理员自动清理任务，避免误删原图。不要配置会删除全部照片的生命周期规则。

隐私边界：数据库 RLS、私有文件和 HTTPS 保护访问；项目管理员仍有能力读取数据。本项目不提供端到端加密，也不会承诺第三方服务不可见。
