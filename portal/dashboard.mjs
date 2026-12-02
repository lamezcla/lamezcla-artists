import { loadWordPressCoverage } from "./wordpress-coverage.mjs";

const roster = [
  { artistId: "romeo-santos", name: "Romeo Santos", wordpressTagId: 662 },
  { artistId: "prince-royce", name: "Prince Royce", wordpressTagId: 432 },
  { artistId: "marc-anthony", name: "Marc Anthony", wordpressTagId: 709 },
];

const artistSelect = document.querySelector("#artist");
const retry = document.querySelector("#retry");
const status = document.querySelector("#status");
const total = document.querySelector("#total");
const list = document.querySelector("#articles");
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
let coverage;

for (const artist of roster) {
  artistSelect.add(new Option(artist.name, artist.artistId));
}

function render() {
  const artist = coverage.artists.find(entry => entry.artistId === artistSelect.value);
  const posts = artist ? artist.articles : coverage.artists.flatMap(entry => entry.articles);
  const articles = Array.from(new Map(posts.map(post => [post.id, post])).values());
  articles.sort((a, b) => b.date_gmt.localeCompare(a.date_gmt) || b.id - a.id);

  const count = artist ? artist.articleCount : coverage.articleCount;
  document.querySelector("#count").textContent = count;
  document.querySelector("#count-label").textContent = count === 1 ? "published article" : "published articles";
  total.hidden = false;
  status.textContent = count === 0 ? "No published articles for this selection." : "";

  list.replaceChildren(...articles.map(article => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    const title = new DOMParser().parseFromString(article.title.rendered, "text/html").body.textContent;
    const articleUrl = new URL(article.link);
    if (articleUrl.origin === "https://lamezcla.com") {
      link.href = articleUrl.href;
    }
    link.textContent = title;
    const date = document.createElement("time");
    date.dateTime = article.date_gmt + "Z";
    date.textContent = dateFormat.format(new Date(date.dateTime));
    item.append(link, date);
    return item;
  }));
}

async function load() {
  retry.hidden = true;
  artistSelect.disabled = true;
  status.textContent = "Loading published articles…";
  try {
    coverage = await loadWordPressCoverage(roster);
    render();
    artistSelect.disabled = false;
  } catch {
    total.hidden = true;
    list.replaceChildren();
    status.textContent = "Coverage is temporarily unavailable.";
    retry.hidden = false;
  }
}

artistSelect.addEventListener("change", render);
retry.addEventListener("click", load);
load();
