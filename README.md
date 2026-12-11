## 因调用量过大导致服务器IP被屏蔽，今后不再提供示例站点，请自行搭建相关服务
# LanzouAPI
<a href="https://github.com/hanximeng/LanzouAPI/archive/refs/heads/master.zip">下载源码</a>
## 说明
1. 支持检测文件是否被取消

2. 支持带密码的文件分享链接但不支持分享的文件夹

3. 支持生成直链或直接下载

4. 增加ios应用在线安装

5. 解析最终直链

6. 自动识别旧版链接替换为新版并解析

## 使用方法

### 网页解析

启动 PHP 服务后访问 `/resolver.html`。可粘贴链接，也可直接粘贴含「提取码：abcd」的整段分享文字，确认自动填入的链接和密码后再解析。遇到超时或连接失败，可以保留输入并重试。解析完成后可以复制直链或打开下载。本地启动方式见 [DEVELOPMENT.md](DEVELOPMENT.md)。

也可在项目根目录运行 `docker compose up -d --build`，然后访问 `http://127.0.0.1:8001/resolver.html`。

### API 参数

url:蓝奏云外链链接

type:是否直接下载 值：down

pwd:外链密码

### 直接下载：

无密码：?url=https://www.lanzouq.com/iGNHA6th9cd&type=down

有密码：?url=https://www.lanzouq.com/i42Xxebssfg&type=down&pwd=1234


### 输出直链：

无密码：?url=https://www.lanzouq.com/iGNHA6th9cd

有密码：?url=https://www.lanzouq.com/i42Xxebssfg&pwd=1234

## 反馈
Github或许无法及时回复处理，以下为其余联系方式。

### Gmail
hanximeng.com@gmail.com

## 本项目仅供学习交流，项目作者不保证其稳定性，如因站点变动导致无法使用继而对作者进行人身攻击，作者可选择随时停更或删除项目。
