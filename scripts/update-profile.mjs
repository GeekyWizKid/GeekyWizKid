import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const USERNAME = "GeekyWizKid";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";

const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "geekywizkid-profile-bot",
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function fetchJson(url) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchAllOwnedRepos(username) {
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await fetchJson(
      `https://api.github.com/users/${username}/repos?per_page=100&type=owner&page=${page}`,
    );
    if (!Array.isArray(batch) || batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

function levelToNum(level) {
  const map = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };
  return map[level] ?? 0;
}

const FALLBACK = {
  username: USERNAME,
  name: "温州程序员劝退师",
  followers: 66,
  originalRepos: 43,
  totalStars: 1119,
  writingHelperStars: 648,
  videoServiceStars: 204,
  gJavaDocStars: 94,
  contributions365d: 560,
  refreshedAt: new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
  calendarWeeks: [],
};

async function main() {
  const outDir = path.resolve("data");
  const outFile = path.join(outDir, "profile.json");

  let existing = {};
  if (existsSync(outFile)) {
    try {
      existing = JSON.parse(await readFile(outFile, "utf8"));
    } catch {
      existing = {};
    }
  }

  const data = {
    ...FALLBACK,
    ...existing,
    calendarWeeks: Array.isArray(existing.calendarWeeks) ? existing.calendarWeeks : [],
    refreshedAt: FALLBACK.refreshedAt,
  };

  try {
    const [user, repos] = await Promise.all([
      fetchJson(`https://api.github.com/users/${USERNAME}`),
      fetchAllOwnedRepos(USERNAME),
    ]);

    const originals = repos.filter((r) => !r.fork);
    const totalStars = originals.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
    const findStars = (name, fallback) => {
      const repo = originals.find((r) => r.name.toLowerCase() === name.toLowerCase());
      return repo ? repo.stargazers_count : fallback;
    };

    data.followers = user.followers ?? data.followers;
    data.originalRepos = originals.length || data.originalRepos;
    data.totalStars = totalStars || data.totalStars;
    data.writingHelperStars = findStars("writing-helper", data.writingHelperStars);
    data.videoServiceStars = findStars("video_processing_service", data.videoServiceStars);
    data.gJavaDocStars = findStars("GJavaDoc", data.gJavaDocStars);
  } catch (err) {
    console.warn("REST refresh partial fallback:", err.message);
  }

  if (TOKEN) {
    try {
      const gqlRes = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `{
            user(login: "${USERNAME}") {
              contributionsCollection {
                contributionCalendar {
                  totalContributions
                  weeks {
                    contributionDays {
                      contributionLevel
                    }
                  }
                }
              }
            }
          }`,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (gqlRes.ok) {
        const gql = await gqlRes.json();
        const cal = gql?.data?.user?.contributionsCollection?.contributionCalendar;
        const total = cal?.totalContributions || 0;
        if (total > 0) data.contributions365d = total;
        if (Array.isArray(cal?.weeks) && cal.weeks.length >= 52) {
          data.calendarWeeks = cal.weeks
            .slice(-52)
            .map((w) => w.contributionDays.map((d) => levelToNum(d.contributionLevel)));
        }
      }
    } catch (err) {
      console.warn("GraphQL contrib fallback:", err.message);
    }
  }

  await mkdir(outDir, { recursive: true });
  await writeFile(outFile, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  console.log(
    `Updated data/profile.json: ${data.totalStars} stars, ${data.followers} followers, ${data.contributions365d} contributions, ${data.calendarWeeks.length} weeks.`,
  );
}

main();
