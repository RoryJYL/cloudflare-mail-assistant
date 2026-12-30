import { ArrowDownIcon } from "@phosphor-icons/react/dist/ssr/ArrowDown";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react/dist/ssr/EnvelopeSimple";
import { EyeIcon } from "@phosphor-icons/react/dist/ssr/Eye";
import { EyeSlashIcon } from "@phosphor-icons/react/dist/ssr/EyeSlash";
import { ImageSquareIcon } from "@phosphor-icons/react/dist/ssr/ImageSquare";

export function SafeReading({ en }: { en: boolean }) {
  return (
    <section id="safe-reading" className="wrap" aria-labelledby="reading-title">
      <div className="reading-copy">
        <h2 id="reading-title">
          {en ? "Safer " : "安全阅读"}
          <em>{en ? "email reading" : "邮件原文"}</em>
        </h2>
        <p>
          {en
            ? "Keep the layout and inline images of the original email. The dashboard filters the HTML and opens it in a browser sandbox that blocks scripts and form submissions."
            : "邮件保留原有排版和内嵌图片。工作台先过滤 HTML，再用浏览器沙箱隔离正文，阻止脚本运行和表单提交。"}
        </p>
        <p>
          {en
            ? "Rules and AI decide when to load external images. You can show or hide them for each message."
            : "系统根据规则和 AI 判断是否加载外部图片。你也可以为每封邮件单独显示或隐藏图片。"}
        </p>
        <a className="text-link" href="#external-images">
          {en ? "When do external images load?" : "什么时候会加载外部图片？"}
          <ArrowDownIcon weight="bold" />
        </a>
      </div>
      <article className="postcard" aria-labelledby="postcard-title">
        <details open>
          <summary>
            <span>
              <EnvelopeSimpleIcon size={19} weight="bold" />
              {en ? "Sample email" : "示例邮件"}
            </span>
            <span className="hide-picture">
              <EyeSlashIcon size={17} />
              {en ? "Hide image" : "隐藏外部图片"}
            </span>
            <span className="show-picture">
              <EyeIcon size={17} />
              {en ? "Show image" : "显示外部图片"}
            </span>
          </summary>
          <img
            className="postcard-landscape"
            src="/valley.webp"
            alt={en ? "The village post office in a meadow" : "山谷花田里的小邮局"}
            width="2172"
            height="724"
            loading="lazy"
          />
        </details>
        <div className="postcard-placeholder">
          <ImageSquareIcon size={32} />
          {en ? "External image hidden" : "外部图片已隐藏"}
        </div>
        <div className="postcard-message">
          <div>
            <h3 id="postcard-title">{en ? "A postcard from the valley" : "来自山谷的明信片"}</h3>
            <p>
              {en
                ? "The daisies are back outside the post office. Wish you were here!"
                : "邮局门前的雏菊开了，给你寄来一片春天。"}
            </p>
          </div>
          <img src="/courier.webp" width="76" height="55" alt="" loading="lazy" />
        </div>
      </article>
    </section>
  );
}
