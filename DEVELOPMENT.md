# 本地二开

## Docker Compose

安装 Docker 和 Compose 后，在项目根目录运行：

```sh
docker compose up -d --build
```

- 网页：`http://127.0.0.1:8001/resolver.html`
- API：`http://127.0.0.1:8001/index.php`（原有 `/` 也继续返回 API 响应）
- 端口冲突时：`LZAPI_PORT=8080 docker compose up -d --build`
- 查看日志：`docker compose logs -f lanzouapi`；停止并移除容器：`docker compose down`。

Docker 镜像已包含 PHP 和 `curl` 扩展，无需在宿主机安装 PHP。修改源码后重新执行构建命令即可。缓存留在容器内，重建容器时不保留。Compose 默认监听 `0.0.0.0:8001`；只在本机开发时，可在 `.env` 中设 `LZAPI_HOST=127.0.0.1` 再启动。接口会请求用户提供的 URL，且未验证上游 TLS 证书，请限制外部访问来源。

## 本机 PHP

入口是 `index.php`，包含请求参数处理、分享链接解析、直链输出和文件缓存。当前项目没有 Composer 依赖，需要 PHP CLI 和 PHP 的 `curl` 扩展。

在项目根目录执行：

```sh
php --ri curl
php -l index.php
php -S 127.0.0.1:8001
```

浏览器打开 `http://127.0.0.1:8001/resolver.html` 使用网页解析工具。网页与 `index.php` 由同一个服务提供，无需安装前端依赖；直接双击 HTML 文件不能解析。原有首页和 API 路径不变。

另开终端做一次不依赖上游的冒烟检查：

```sh
curl -fsS http://127.0.0.1:8001/
```

预期返回 JSON，其中包含 `"code": 400` 和 `"msg": "请输入URL"`。需要联调解析时，用自己有权访问的蓝奏云文件分享链接，参数见 `README.md`。成功结果默认写入 `cache/`，该目录已加入忽略规则。

本地服务只监听回环地址。原版会按请求中的 URL 发起上游请求且关闭了 TLS 证书校验，不要直接暴露到公网。
