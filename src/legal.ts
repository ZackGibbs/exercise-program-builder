import "./styles.css";
import { cookieBannerMarkup, wireCookieBanner } from "./ui/cookieBanner.ts";

/**
 * The legal pages are static HTML so they are readable with no JavaScript. The
 * only thing this adds is the cookie banner, which renders nothing in v1 because
 * no cookie is set and the ads flag is off.
 */
const banner = cookieBannerMarkup();
if (banner) {
  const host = document.querySelector<HTMLElement>(".wrap");
  host?.insertAdjacentHTML("afterbegin", banner);
  if (host) wireCookieBanner(host);
}
