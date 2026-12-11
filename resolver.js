'use strict';

const form = document.querySelector('#resolver');
const share = document.querySelector('#share');
const password = document.querySelector('#password');
const submit = document.querySelector('#submit');
const statusText = document.querySelector('#status');
const errorText = document.querySelector('#error');
const retry = document.querySelector('#retry');
const result = document.querySelector('#result');
const fileDetails = document.querySelector('#file-details');
const direct = document.querySelector('#direct');
const download = document.querySelector('#download');
let autoPasswordLink = null;

function parseWebUrl(value) {
    if (typeof value !== 'string') return null;
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url : null;
    } catch {
        return null;
    }
}

function readShareText(text) {
    const links = new Set();
    const remainder = text.replace(/https?:\/\/[^\s<>"'`，。；、！？：）】》」』]+/gi, (match) => {
        const link = match.replace(/[),.;!?\]}]+$/, '');
        if (parseWebUrl(link)) links.add(link);
        return ' ';
    });
    const code = remainder.match(/(?:提取码|访问码|访问密码|分享密码|密码|提取碼|訪問碼|密碼)\s*[:：=]?\s*[【「『“"']?([a-z0-9]{1,32})(?![a-z0-9])/i);
    return { links: [...links], code: code?.[1] ?? '' };
}

function showError(message, canRetry = false, field = null) {
    statusText.textContent = '';
    errorText.textContent = message;
    retry.hidden = !canRetry;
    if (field) field.setAttribute('aria-invalid', 'true');
}

function clearFeedback() {
    errorText.textContent = '';
    statusText.textContent = '';
    retry.hidden = true;
    result.hidden = true;
    direct.value = '';
    download.removeAttribute('href');
    share.removeAttribute('aria-invalid');
    password.removeAttribute('aria-invalid');
}

function clearOldAutoPassword() {
    if (autoPasswordLink && autoPasswordLink !== share.value.trim()) {
        password.value = '';
        autoPasswordLink = null;
    }
}

function fillShareText(parsed) {
    share.value = parsed.links[0];
    clearOldAutoPassword();
    if (parsed.code) {
        password.value = parsed.code;
        autoPasswordLink = share.value;
    }
}

function showApiError(payload) {
    const message = typeof payload.msg === 'string' ? payload.msg.trim() : '';
    if (payload.error === 'UNSUPPORTED_FOLDER' || /文件夹.*不支持|不支持.*文件夹/.test(message)) {
        showError('不支持解析文件夹。请打开文件夹，复制其中单个文件的分享链接。');
    } else if (/文件取消分享|文件不存在|分享(?:已)?(?:取消|失效|过期)|链接(?:已)?(?:失效|过期)/.test(message)) {
        showError('此分享已失效或文件已被取消分享，请向分享者索取新链接。');
    } else if (/请输入.*(?:密码|提取码)/.test(message)) {
        showError('此分享需要密码，请填写分享密码后再解析。', false, password);
    } else if (/(?:密码|提取码).*(?:不正确|无效|错误|不对|有误)|(?:错误|无效)的?(?:密码|提取码)/.test(message)) {
        showError('分享密码不正确，请核对后重新解析。', false, password);
    } else if (payload.error === 'UPSTREAM_TIMEOUT' || /超时/.test(message)) {
        showError('蓝奏云响应超时，可以直接重试。', true);
    } else if (/未找到.*(?:下载|密码页)/.test(message)) {
        showError('未找到文件的下载入口。请在蓝奏云打开原链接，确认它是仍有效的单文件分享。', true);
    } else {
        showError(message || '解析失败，请检查分享链接和密码后重试。', true);
    }
}

share.addEventListener('paste', (event) => {
    if (share.readOnly) return;
    const text = event.clipboardData?.getData('text/plain');
    if (!text) return;
    const parsed = readShareText(text);
    if (!parsed.links.length) return;
    event.preventDefault();
    clearFeedback();
    if (parsed.links.length > 1) {
        share.value = text;
        clearOldAutoPassword();
        showError('这段文字包含多个链接，请只复制要解析的文件链接。', false, share);
        return;
    }
    fillShareText(parsed);
    statusText.textContent = parsed.code ? '已填入链接和分享密码，请确认后解析。' : '已填入分享链接，请确认后解析。';
});

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    clearFeedback();
    let shareUrl = share.value.trim();
    if (!/^https?:\/\/[^\s]+$/i.test(shareUrl) || !parseWebUrl(shareUrl)) {
        const parsed = readShareText(shareUrl);
        if (parsed.links.length !== 1) {
            const message = parsed.links.length > 1 ? '请一次只输入一个分享链接。'
                : shareUrl ? '未找到完整链接，请粘贴以 http:// 或 https:// 开头的分享链接。' : '请先粘贴分享链接。';
            showError(message, false, share);
            share.focus();
            return;
        }
        fillShareText(parsed);
        shareUrl = share.value;
    }

    const requestUrl = new URL('./index.php', window.location.href);
    requestUrl.searchParams.set('url', shareUrl);
    if (password.value) requestUrl.searchParams.set('pwd', password.value);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 65000);
    submit.disabled = true;
    share.readOnly = true;
    password.readOnly = true;
    form.setAttribute('aria-busy', 'true');
    statusText.textContent = '正在解析，请稍候…';
    try {
        const response = await fetch(requestUrl, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) {
            showError(`接口暂时无法使用（HTTP ${response.status}）。请稍后重试。`, true);
            return;
        }
        const payload = await response.json().catch((error) => {
            if (error.name === 'AbortError') throw error;
            return null;
        });
        if (!payload || typeof payload !== 'object' || !('code' in payload)) {
            showError('接口未返回预期的数据，请确认页面和 PHP 接口由同一个服务提供。', true);
            return;
        }
        if (payload.code !== 200) {
            showApiError(payload);
            return;
        }
        const directUrl = parseWebUrl(payload.downUrl);
        if (!directUrl) {
            showError('接口未返回有效的下载直链。', true);
            return;
        }
        fileDetails.textContent = [payload.name, payload.filesize]
            .filter((item) => typeof item === 'string' && item.trim()).join(' · ');
        fileDetails.hidden = !fileDetails.textContent;
        direct.value = payload.downUrl;
        download.href = directUrl.href;
        result.hidden = false;
        statusText.textContent = '解析成功。';
    } catch (error) {
        showError(error.name === 'AbortError' ? '等待解析结果超时，可以直接重试。' : '无法连接解析接口，请检查本地 PHP 服务后重试。', true);
    } finally {
        window.clearTimeout(timer);
        if (result.hidden) statusText.textContent = '';
        submit.disabled = false;
        share.readOnly = false;
        password.readOnly = false;
        form.removeAttribute('aria-busy');
    }
});

share.addEventListener('input', () => {
    clearOldAutoPassword();
    clearFeedback();
});
password.addEventListener('input', () => {
    autoPasswordLink = null;
    clearFeedback();
});
retry.addEventListener('click', () => form.requestSubmit(submit));

document.querySelector('#copy').addEventListener('click', async () => {
    if (result.hidden) return;
    try {
        await navigator.clipboard.writeText(direct.value);
        statusText.textContent = '已复制直链。';
    } catch {
        direct.focus();
        direct.select();
        statusText.textContent = '无法自动复制，请手动复制选中的直链。';
    }
});

submit.disabled = false;
