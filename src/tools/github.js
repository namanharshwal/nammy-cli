import { fetchT } from '../http.js';
/**
 * Github tool — interact with GitHub via the REST API.
 * Requires GITHUB_TOKEN environment variable for authenticated requests.
 */

export async function github({ action = 'repos', owner, repo, issueNumber, prNumber, title, body, state = 'open', limit = 10 }, workdir) {
  try {
    const token = process.env.GITHUB_TOKEN;
    const headers = {
      'User-Agent': 'nammy-cli/2.0.0',
      'Accept': 'application/vnd.github+json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    };

    let url = '';
    switch (action) {
      case 'repos':
        url = owner ? `https://api.github.com/users/${owner}/repos?per_page=${limit}`
          : `https://api.github.com/user/repos?per_page=${limit}`;
        break;
      case 'issues':
        if (!owner || !repo) return { error: 'Owner and repo required: --github issues --owner user --repo repo' };
        url = `https://api.github.com/repos/${owner}/${repo}/issues?state=${state}&per_page=${limit}`;
        break;
      case 'prs':
        if (!owner || !repo) return { error: 'Owner and repo required: --github prs --owner user --repo repo' };
        url = `https://api.github.com/repos/${owner}/${repo}/pulls?state=${state}&per_page=${limit}`;
        break;
      case 'create-issue':
        if (!owner || !repo || !title) return { error: 'Owner, repo, and title required' };
        url = `https://api.github.com/repos/${owner}/${repo}/issues`;
        break;
      case 'create-pr':
        if (!owner || !repo || !title) return { error: 'Owner, repo, and title required' };
        url = `https://api.github.com/repos/${owner}/${repo}/pulls`;
        break;
      default:
        return { error: `Unknown github action: ${action}. Use: repos, issues, prs, create-issue, create-pr` };
    }

    const fetchOpts = { headers };
    if (action === 'create-issue' || action === 'create-pr') {
      fetchOpts.method = 'POST';
      fetchOpts.body = JSON.stringify({ title, body: body || '' });
    }

    const res = await fetchT(url, fetchOpts);
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { error: `GitHub API returned ${res.status}: ${errText}` };
    }

    const data = await res.json();

    if (action === 'repos') {
      return {
        content: data.map((r) => `${r.full_name || r.name} — ${r.description || '(no description)'} — ⭐${r.stargazers_count || 0}`).join('\n'),
        count: data.length,
      };
    }

    if (action === 'issues' || action === 'prs') {
      return {
        content: data.map((i) => `#${i.number || i.id} — ${i.title} — ${i.state} — ${i.user?.login || 'unknown'}`).join('\n'),
        count: data.length,
      };
    }

    if (action === 'create-issue' || action === 'create-pr') {
      return { content: `Created: ${data.html_url}`, url: data.html_url, number: data.number };
    }

    return { content: JSON.stringify(data, null, 2) };
  } catch (err) {
    return { error: err.message };
  }
}
