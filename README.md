# LZAPI · 蓝奏云文件直链解析

LZAPI 是从 LanzouAPI 二次开发的自托管工具。可以在网页上解析蓝奏云分享，也可以通过 HTTP 接口获取直链或跳转下载，供 BoxAPI 等项目调用。默认使用宿主机的 **8001** 端口，不占用 8000。

- 支持有提取码和无提取码的**单文件分享**，不支持文件夹分享。
- 网页支持粘贴完整分享文字、重试、复制直链和打开下载。
- 文件取消分享、提取码错误或上游异常时，接口会返回错误信息。直链可能过期，请在需要下载时重新解析，不要把直链永久保存为下载地址。

## Docker Compose 部署

### 1. 准备环境

确保 Docker 已启动、当前用户有权限访问 Docker，并安装了 Compose 插件。以下命令使用 `docker compose`（中间是空格）：

```sh
docker version
docker compose version
```

镜像自带 PHP 8.4、Apache 和 PHP cURL 扩展，不需要在宿主机另装 PHP 或配置数据库。首次构建需要能够拉取基础镜像，服务运行时需要能够访问蓝奏云及其下载域名。

### 2. 构建并启动

首次部署：

```sh
git clone https://github.com/Sanritian/LZAPI.git
cd LZAPI
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

已有源码的用户直接进入项目根目录，从 `docker compose config --quiet` 开始运行。默认把宿主机的 `0.0.0.0:8001` 映射到容器的 `80` 端口，接受本机和外部 IPv4 连接。远程访问时，把下表地址里的 `127.0.0.1` 换成服务器的公网 IP；服务器需要有可达的公网 IP，防火墙和云安全组也要允许可信来源访问 TCP 8001。

| 用途 | 默认地址 |
| --- | --- |
| 网页解析工具 | `http://127.0.0.1:8001/resolver.html` |
| API 基础地址 | `http://127.0.0.1:8001/` |
| 兼容 API 入口 | `http://127.0.0.1:8001/index.php` |

### 3. 验证服务

```sh
curl -fsS 'http://127.0.0.1:8001/'
curl -fsS -o /dev/null 'http://127.0.0.1:8001/resolver.html'
```

第一条命令应返回包含 `"code": 400` 和 `"msg": "请输入URL"` 的 JSON。这是未提供 `url` 时的正常响应，并不表示部署失败。第二条命令成功退出表示网页可以访问。以上检查不依赖蓝奏云；验证实际下载时，还应使用一个有效且有权访问的单文件分享链接。

### 4. 更换端口或限制监听地址（可选）

若本机的 8001 已被占用，在项目根目录创建 `.env`（已有则只修改对应项）：

```dotenv
LZAPI_PORT=8080
```

如果只给同机应用或宿主机上的反向代理使用，可在 `.env` 设置 `LZAPI_HOST=127.0.0.1`。修改后执行 `docker compose up -d --build` 使配置生效。修改端口后，访问地址、验证命令和 BoxAPI 设置也要改用新端口；容器端口仍为 `80`。当前 shell 中的同名变量优先于 `.env`。

### 5. 查看日志、更新与停止

以下命令均在项目根目录执行：

| 操作 | 命令 |
| --- | --- |
| 查看容器和端口 | `docker compose ps` |
| 跟踪最近的日志（按 Ctrl+C 退出，不会停止服务） | `docker compose logs --tail=100 -f lanzouapi` |
| 拉取仓库更新并重建 | `git pull --ff-only`，然后执行 `docker compose up -d --build` |
| 本地修改源码后重新部署 | `docker compose up -d --build` |
| 停止并移除容器 | `docker compose down` |

解析成功后默认缓存 900 秒（15 分钟）。缓存没有挂载到宿主机，容器移除或重建后会丢失；缓存时间也不等于直链有效期。Docker 镜像中的 Apache 禁止通过 HTTP 直接访问缓存目录。

## 网页使用

打开 `http://127.0.0.1:8001/resolver.html`，粘贴单独的分享链接，或粘贴包含提取码的整段文字，例如 `https://example.lanzouq.com/example 密码:abcd`。页面会尝试拆分链接和提取码，确认后点击解析。解析完成后可复制直链或打开下载；请求失败时可保留输入再试。

## HTTP API

使用 `GET /?url=分享链接`，**不需要带 `index.php`**；已有客户端仍可使用 `GET /index.php?url=分享链接`。

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `url` | 是 | 蓝奏云单文件分享链接，只填 URL，不要混入 `密码:abcd` 等文本。 |
| `pwd` | 否 | 分享提取码；分享需要提取码时填写，无提取码时省略。 |
| `type` | 否 | 省略时返回 JSON；设为 `down` 时，解析成功后重定向到下载地址。 |

以下命令中的分享链接和提取码是占位示例，请替换为实际值。使用 `--data-urlencode` 可保留分享链接或提取码中的特殊字符。

### 获取直链（JSON）

```sh
curl -sS -G 'http://127.0.0.1:8001/' \
  --data-urlencode 'url=https://example.lanzouq.com/example' \
  --data-urlencode 'pwd=abcd'
```

无提取码时，删掉上一行的续行符和最后一行 `pwd` 参数。成功响应示例：

```json
{
  "code": 200,
  "msg": "解析成功",
  "name": "example.zip",
  "filesize": "12 MB",
  "downUrl": "https://download.example.com/example.zip"
}
```

调用方应判断 JSON 中的 `code` 为 `200` 且 `downUrl` 非空后再跳转。`name` 和 `filesize` 可能为空，缓存命中时可能多出 `"fromCache": true`。解析失败通常返回 JSON `code: 400` 和 `msg`；这里的 `code` 是**业务状态**，HTTP 状态仍可能是 `200`，不能只检查 HTTP 状态。

### 下载跳转

```sh
curl -sS -i -G 'http://127.0.0.1:8001/' \
  --data-urlencode 'url=https://example.lanzouq.com/example' \
  --data-urlencode 'type=down'
```

解析成功时返回 HTTP `302`，响应头 `Location` 是下载地址。上面的命令只检查响应，不跟随跳转；浏览器通常会自动跟随。带提取码的分享请另外传入 `pwd`。解析失败时仍返回错误 JSON，不会跳转。

## 对接 BoxAPI

1. 在 BoxAPI 后台的「软件源库 → 蓝奏云下载解析」填写解析服务的**基础地址**，例如 `http://127.0.0.1:8001/`，不要附带 `?url=` 或 `type=down`。
2. 编辑软件时，在「HTTPS 下载地址」中填入蓝奏云单文件分享链接。有提取码时，可粘贴形如 `https://example.lanzouq.com/example 密码:abcd` 的分享文字。
3. 保存后，从前台点击下载验证。BoxAPI 会请求解析服务取得 `downUrl` 并把访客导向该地址。

`127.0.0.1:8001` 仅适用于 BoxAPI 能访问 LZAPI 所在宿主机回环地址的情况。如果 BoxAPI 在独立容器内，`127.0.0.1` 指向 BoxAPI 自己。此时可让两个服务加入同一个 Docker 网络，并填写可解析的 LZAPI 服务名和容器端口，例如 `http://lanzouapi:80/`（前提是该网络能解析 `lanzouapi`）。不要为对接而直接开放到公网。

## 本地开发（不使用 Docker）

安装 PHP CLI 和 PHP cURL 扩展，在项目根目录运行：

```sh
php --ri curl
php -l index.php
php -S 127.0.0.1:8001
```

若 Docker 已占用 8001，请为 PHP 选择另一空闲端口，并使用对应的访问地址。网页不需要前端构建，但要从 PHP 服务访问，不能双击 HTML 文件运行解析。更多说明见 [DEVELOPMENT.md](DEVELOPMENT.md)。

## 常见问题与安全说明

- **网页打不开**：先在服务器本机验证 `/resolver.html`，再用 `docker compose ps` 检查端口映射。本机可访问但外网不通时，检查浏览器使用的公网 IP 和端口，以及防火墙、云安全组或路由的放行规则。
- **PHP 提示无法读取 `/var/www/html/index.php`（`Permission denied`）**：用 `docker compose up -d --build --force-recreate` 重新构建并创建容器。若自行把宿主机目录挂载到 `/var/www/html`，挂载会覆盖镜像里的文件和权限；优先移除该挂载，或检查挂载文件和目录是否允许容器用户 `www-data` 读取和进入。
- **网页能打开，但解析失败**：确认分享未被取消、不是文件夹、提取码正确，并检查 Docker 日志及服务器到蓝奏云的网络连接。上游页面改版或限流也可能导致解析失败。
- **不建议直接公开部署**：当前接口会根据传入的 URL 发起请求，且未校验上游 TLS 证书。建议只供可信调用方在本机或受控私有网络使用。提取码通过查询参数传输，不要将真实链接和提取码贴到公开问题、日志或截图中。

## 许可与反馈

项目基于 LanzouAPI，采用 [MIT 许可证](LICENSE)。问题可提交到本仓库的 Issues，请附上脱敏后的部署方式、复现步骤与接口错误信息。
