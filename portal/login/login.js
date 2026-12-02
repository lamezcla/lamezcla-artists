const decisionLabels = {
  selected_for_coverage: "Selected for coverage",
  published: "Published",
  closed: "Closed",
  proposal_sent: "Proposal sent",
  booked: "Booked",
};
const editorialDecisions = ["selected_for_coverage", "published"];
const campaignDecisions = ["proposal_sent", "booked"];
const coverageChannels = { website: "LaMezcla.com article", app: "LaMezcla Music App placement" };

function reviewStatusLabel(status) {
  return decisionLabels[status] ?? status.replaceAll("_", " ");
}

const login = document.querySelector("#login");
const portalHeading = document.querySelector("#portal-heading");
const workspace = document.querySelector("#workspace");
const status = document.querySelector("#status");
const signOut = document.querySelector("#logout");
const projectUrl = document.querySelector('[name="portal-supabase-url"]').content;
const publishableKey = document.querySelector('[name="portal-supabase-publishable-key"]').content;

function organizationPanel(client, organization, membership, onNameChange) {
  const panel = document.createElement("div");
  const summary = document.createElement("h2");
  summary.className = "workspace-name";
  summary.hidden = Boolean(onNameChange);
  summary.textContent = organization.name;
  panel.append(summary);

  const content = document.createElement("div");
  content.innerHTML = `
    <div class="workspace-layout">
      <nav aria-label="Workspace views">
        <button type="button" data-view="overview" aria-current="page">Overview</button>
        <button type="button" data-view="profile">Organization profile</button>
        <button type="button" data-view="roster">Artist roster</button>
        <button type="button" data-view="coverage">Coverage &amp; Performance</button>
        <button type="button" data-view="releases">Releases &amp; Announcements</button>
      </nav>
      <div>
        <section data-panel="overview">
          <h2>Workspace overview</h2>
          <div class="metrics">
            <div><strong data-metric="artists">—</strong>Approved artists</div>
            <div><strong data-metric="requests">—</strong>Pending roster requests</div>
          </div>
        </section>
        <section data-panel="profile" hidden>
    <h2>Organization profile</h2>
    <form>
      <label>Company name <input name="name" required maxlength="200"></label>
      <label>Organization type
        <select name="kind">
          <option value="label">Record label</option>
          <option value="management">Management</option>
          <option value="publicity">Publicity</option>
          <option value="distribution">Distribution</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label>Website <input name="website_url" type="url" maxlength="2048"></label>
      <label>Logo URL <input name="logo_url" type="url" maxlength="2048"></label>
      <label>Press email <input name="press_email" type="email" maxlength="254"></label>
      <button type="submit">Save profile</button>
      <p role="status"></p>
    </form>
        </section>
        <section data-panel="roster" hidden>
    <h2>Artist roster</h2>
    <ul aria-label="Approved artists"></ul>
    <h3>Roster requests</h3>
    <ul aria-label="Roster request statuses"></ul>
    <form>
      <label>Artist name <input name="artist" required maxlength="200"></label>
      <label>Representation link (optional) <input name="proof" type="url" maxlength="2048" pattern="https://.+"></label>
      <button type="submit">Request artist access</button>
      <p role="status"></p>
    </form>
        </section>
        <section data-panel="coverage" hidden>
          <h2>Coverage &amp; Performance</h2>
          <div class="coverage-filters">
          <label>Artist <select data-stats-artist><option value="">All approved artists</option></select></label>
          <label>View period
            <select data-stats-period>
              <option value="lifetime_views">Lifetime</option>
              <option value="views_7d">Last 7 days</option>
              <option value="views_30d">Last 30 days</option>
            </select>
          </label>
          </div>
          <p data-stats-summary role="status"></p>
          <div class="metrics" data-report-metrics hidden>
            <div data-wordpress-metric><strong data-report-views></strong><span data-report-period></span></div>
            <div data-wordpress-metric><strong data-report-count></strong>Matched articles</div>
            <div><strong data-app-track-count></strong>Verified app tracks</div>
          </div>
          <h3 data-articles-heading hidden>Published Articles</h3>
          <ul data-stats-list aria-label="Published article performance"></ul>
          <h3>Published placements</h3>
          <p data-coverage-status role="status"></p>
          <ul data-coverage-list aria-label="Published coverage"></ul>
        </section>
        <section data-panel="releases" hidden>
          <h2>Releases &amp; Announcements</h2>
          <p data-release-access role="status"></p>
          <form data-release-form hidden>
            <label>Artist <select name="artist_id" required></select></label>
            <label>Submission type
              <select name="kind">
                <option value="single">Single</option><option value="ep">EP</option>
                <option value="album">Album</option><option value="video">Video</option>
                <option value="tour">Tour</option><option value="event">Event</option>
                <option value="announcement">Announcement</option><option value="other">Other</option>
              </select>
            </label>
            <label>Purpose
              <select name="purpose">
                <option value="editorial">Editorial pitch</option>
                <option value="paid_campaign">Paid campaign inquiry</option>
              </select>
            </label>
            <label>Title <input name="title" required maxlength="250"></label>
            <label>Announcement date (optional) <input name="announcement_date" type="date"></label>
            <label>Release or event date (optional) <input name="release_or_event_date" type="date"></label>
            <label>Embargo (optional, <span data-timezone></span>) <input name="embargo_until" type="datetime-local"></label>
            <label>Private listening link (optional) <input name="listening_url" type="url" maxlength="2048" pattern="https://.+"></label>
            <label>Press materials link (optional) <input name="press_materials_url" type="url" maxlength="2048" pattern="https://.+"></label>
            <label>Notes (optional) <textarea name="notes" rows="4" maxlength="10000"></textarea></label>
            <button type="submit">Send submission</button>
            <p role="status"></p>
          </form>
          <h3>Recent submissions</h3>
          <ul aria-label="Recent submissions"></ul>
        </section>
      </div>
    </div>`;
  panel.append(content);

  const viewButtons = content.querySelectorAll("[data-view]");
  const viewPanels = content.querySelectorAll("[data-panel]");
  for (const button of viewButtons) {
    button.addEventListener("click", () => {
      for (const control of viewButtons) {
        if (control === button) control.setAttribute("aria-current", "page");
        else control.removeAttribute("aria-current");
      }
      for (const view of viewPanels) view.hidden = view.dataset.panel !== button.dataset.view;
      if (button.dataset.view === "releases") void loadReleases();
      if (button.dataset.view === "coverage") {
        void loadCoverage();
        void loadArtistStats();
      }
    });
  }

  const [profile, request] = content.querySelectorAll("form");
  const [rosterList, requestList] = content.querySelectorAll("ul");
  const canEdit = membership?.role === "admin";
  const fields = ["name", "kind", "website_url", "logo_url", "press_email"];
  for (const field of fields) {
    profile.elements.namedItem(field).value = organization[field] ?? "";
    profile.elements.namedItem(field).readOnly = !canEdit;
  }
  profile.elements.namedItem("kind").disabled = !canEdit;
  profile.querySelector("button").hidden = !canEdit;
  request.hidden = !canEdit;

  function showList(list, entries, fallback) {
    list.replaceChildren();
    for (const entry of entries.length ? entries : [fallback]) {
      const item = document.createElement("li");
      item.textContent = entry;
      list.append(item);
    }
  }

  async function loadRoster() {
    const [roster, requests] = await Promise.all([
      client.from("portal_organization_artists").select("portal_artists(name)").eq("organization_id", organization.id),
      client.from("portal_roster_requests").select("proposed_artist_name,status,portal_artists(name)")
        .eq("organization_id", organization.id).order("created_at", { ascending: false }),
    ]);
    content.querySelector('[data-metric="artists"]').textContent = roster.error ? "—" : roster.data.length;
    content.querySelector('[data-metric="requests"]').textContent = requests.error
      ? "—" : requests.data.filter(row => row.status === "pending").length;
    showList(rosterList, (roster.data ?? []).map(row => row.portal_artists?.name).filter(Boolean).sort(),
      roster.error ? "Could not load approved artists." : "No approved artists yet.");
    showList(requestList, (requests.data ?? []).map(row => {
      const artist = row.proposed_artist_name ?? row.portal_artists?.name ?? "Existing artist";
      return `${artist} — ${row.status}`;
    }), requests.error ? "Could not load roster requests." : "No roster requests yet.");
  }

  function onSubmit(form, action) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const button = form.querySelector("button");
      const feedback = form.querySelector('[role="status"]');
      button.disabled = true;
      feedback.textContent = "";
      try {
        await action(feedback);
      } catch {
        feedback.textContent = "Could not save. Please try again.";
      } finally {
        button.disabled = false;
      }
    });
  }

  const releases = content.querySelector('[data-panel="releases"]');
  const releaseForm = releases.querySelector("form");
  const releaseAccess = releases.querySelector("[data-release-access]");
  const releaseHistory = releases.querySelector("ul");
  const artistSelect = releaseForm.elements.namedItem("artist_id");
  releases.querySelector("[data-timezone]").textContent =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "your local time";
  let releaseLoad = 0;

  function addResponseForm(item, row) {
    const form = document.createElement("form");
    form.innerHTML = `
      <label>Response note <textarea name="note" rows="3" maxlength="10000"></textarea></label>
      <label>Private listening link <input name="listening" type="url" maxlength="2048" pattern="https://.+"></label>
      <label>Press materials link <input name="press" type="url" maxlength="2048" pattern="https://.+"></label>
      <button type="submit">Send update</button>
      <p role="status"></p>`;
    onSubmit(form, async feedback => {
      const values = new FormData(form);
      const note = values.get("note").trim();
      const listening = values.get("listening").trim();
      const press = values.get("press").trim();
      if (!note && !listening && !press) {
        feedback.textContent = "Add a note or a link.";
        return;
      }
      const { data, error } = await client.rpc("portal_respond_to_submission", {
        submission_id: row.id,
        expected_note: row.response_to_submitter,
        response_note: note || null,
        listening_link: listening || null,
        press_link: press || null,
      });
      if (error) throw error;
      if (!data) {
        feedback.textContent = "This request changed. Reopen Releases & Announcements to refresh it.";
        return;
      }
      await loadHistory();
    });
    const disclosure = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Respond to LaMezcla";
    disclosure.append(summary, form);
    item.append(disclosure);
  }

  async function loadHistory() {
    try {
      const { data, error } = await client.from("portal_submissions")
        .select("id,title,purpose,status,response_to_submitter,partner_response,coverage_channel,coverage_url,portal_artists(name)")
        .eq("organization_id", organization.id).order("created_at", { ascending: false }).limit(25);
      if (error) throw error;
      showList(releaseHistory, data.map(row => {
        const artist = row.portal_artists?.name ?? "Artist";
        const purpose = row.purpose === "paid_campaign" ? "Campaign inquiry" : "Editorial pitch";
        const status = reviewStatusLabel(row.status);
        const response = row.response_to_submitter ? ` · LaMezcla: ${row.response_to_submitter}` : "";
        return `${artist} · ${row.title} · ${purpose} · ${status}${response}${row.partner_response ? ` · Partner update: ${row.partner_response}` : ""}`;
      }), "No submissions yet.");
      data.forEach((row, index) => {
        const item = releaseHistory.children[index];
        if (membership && row.status === "needs_info") addResponseForm(item, row);
        if (row.status === "published") {
          let url;
          try { url = new URL(row.coverage_url); } catch { return; }
          if (url.protocol !== "https:") return;
          const link = document.createElement("a");
          link.href = url.href;
          link.textContent = coverageChannels[row.coverage_channel] ?? "View coverage";
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          const placement = document.createElement("p");
          placement.append(link);
          item.append(placement);
        }
      });
    } catch {
      showList(releaseHistory, [], "Could not load submissions.");
    }
  }

  const statsArtist = content.querySelector("[data-stats-artist]");
  const statsPeriod = content.querySelector("[data-stats-period]");
  const statsSummary = content.querySelector("[data-stats-summary]");
  const statsList = content.querySelector("[data-stats-list]");
  let articleStats = [];
  let appTracks = null;
  let statsLoad = 0;

  function renderArtistStats() {
    statsList.replaceChildren();
    const metrics = content.querySelector("[data-report-metrics]");
    const articlesHeading = content.querySelector("[data-articles-heading]");
    const verifiedTracks = new Set((appTracks ?? [])
      .filter(row => !statsArtist.value || statsArtist.value === row.artist_id)
      .map(row => row.sound_id));
    const formatter = new Intl.NumberFormat();
    content.querySelector("[data-app-track-count]").textContent = appTracks === null ? "—" : formatter.format(verifiedTracks.size);
    metrics.hidden = false;
    const period = statsPeriod.value;
    const uniquePosts = new Map();
    for (const row of articleStats) {
      if (statsArtist.value && statsArtist.value !== row.artist_id) continue;
      const previous = uniquePosts.get(row.wordpress_post_id);
      if (!previous || row.period_end > previous.period_end) uniquePosts.set(row.wordpress_post_id, row);
    }
    const articles = Array.from(uniquePosts.values()).sort((a, b) => b.published_on.localeCompare(a.published_on));
    articlesHeading.hidden = !articles.length;
    for (const card of metrics.querySelectorAll("[data-wordpress-metric]")) card.hidden = !articles.length;
    if (!articles.length) {
      statsSummary.textContent = "No matched published articles for this selection.";
      return;
    }
    const views = articles.reduce((total, row) => total + Number(row[period]), 0);
    const periodLabel = period === "lifetime_views" ? "Lifetime views" : period === "views_7d" ? "Views in the last 7 days" : "Views in the last 30 days";
    content.querySelector("[data-report-views]").textContent = formatter.format(views);
    content.querySelector("[data-report-period]").textContent = periodLabel;
    content.querySelector("[data-report-count]").textContent = formatter.format(articles.length);
    metrics.hidden = articlesHeading.hidden = false;
    const dates = new Set(articles.map(row => row.period_end));
    const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
    const displayDate = date => dateFormat.format(new Date(date + "T00:00:00Z"));
    statsSummary.textContent = dates.size === 1 ? `Article stats through ${displayDate(articles[0].period_end)}` : "Article stats · Dates vary by article";
    for (const row of articles) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = row.article_url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = row.title;
      const description = document.createElement("div");
      const date = document.createElement("p");
      date.textContent = `Published ${displayDate(row.published_on)}`;
      if (dates.size > 1) date.textContent += ` · Stats through ${displayDate(row.period_end)}`;
      description.append(link, date);
      const metric = document.createElement("span");
      metric.textContent = `${formatter.format(row[period])} views`;
      item.append(description, metric);
      statsList.append(item);
    }
  }

  async function loadArtistStats() {
    const request = ++statsLoad;
    statsSummary.textContent = "Loading article stats…";
    content.querySelector("[data-report-metrics]").hidden = true;
    content.querySelector("[data-articles-heading]").hidden = true;
    statsList.replaceChildren();
    statsArtist.disabled = statsPeriod.disabled = true;
    try {
      const { data: roster, error: rosterError } = await client.from("portal_organization_artists")
        .select("artist_id,portal_artists(name)").eq("organization_id", organization.id);
      if (rosterError) throw rosterError;
      const artists = roster.filter(row => row.portal_artists?.name)
        .sort((a, b) => a.portal_artists.name.localeCompare(b.portal_artists.name));
      const rows = [];
      if (artists.length) {
        const ids = artists.map(row => row.artist_id);
        const pageSize = 500;
        for (let offset = 0; ; offset += pageSize) {
          const { data, error } = await client.from("portal_artist_article_stats")
            .select("artist_id,wordpress_post_id,title,article_url,published_on,views_7d,views_30d,lifetime_views,period_end")
            .in("artist_id", ids).order("artist_id").order("wordpress_post_id")
            .range(offset, offset + pageSize - 1);
          if (error) throw error;
          if (request !== statsLoad) return;
          rows.push(...data);
          if (data.length < pageSize) break;
        }
      }
      if (request !== statsLoad) return;
      const previous = statsArtist.value;
      statsArtist.replaceChildren(new Option("All approved artists", ""),
        ...artists.map(row => new Option(row.portal_artists.name, row.artist_id)));
      if (artists.some(row => row.artist_id === previous)) statsArtist.value = previous;
      const tracks = [];
      let trackError = false;
      const ids = artists.map(row => row.artist_id);
      const trackPageSize = 500;
      for (let offset = 0; ids.length; offset += trackPageSize) {
        const { data, error } = await client.from("portal_artist_app_tracks")
          .select("artist_id,sound_id").in("artist_id", ids)
          .order("artist_id").order("sound_id").range(offset, offset + trackPageSize - 1);
        if (request !== statsLoad) return;
        if (error) {
          trackError = true;
          break;
        }
        tracks.push(...data);
        if (data.length < trackPageSize) break;
      }
      appTracks = trackError ? null : tracks;
      articleStats = rows;
      renderArtistStats();
      statsArtist.disabled = statsPeriod.disabled = false;
    } catch {
      if (request === statsLoad) statsSummary.textContent = "Could not load article stats. Reopen this view to retry.";
    }
  }

  statsArtist.addEventListener("change", renderArtistStats);
  statsPeriod.addEventListener("change", renderArtistStats);

  async function loadCoverage() {
    const status = content.querySelector("[data-coverage-status]");
    const list = content.querySelector("[data-coverage-list]");
    status.textContent = "Loading published coverage…";
    list.replaceChildren();
    try {
      const { data, error } = await client.from("portal_submissions")
        .select("title,coverage_channel,coverage_url,portal_artists(name),portal_coverage_snapshots(views_7d,views_30d,period_end)")
        .eq("organization_id", organization.id).eq("status", "published")
        .order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      status.textContent = data.length ? "" : "No published coverage yet.";
      const formatter = new Intl.NumberFormat();
      for (const row of data) {
        const item = document.createElement("li");
        const title = document.createElement("strong");
        title.textContent = `${row.portal_artists?.name ?? "Artist"} · ${row.title}`;
        item.append(title);
        let url;
        try { url = new URL(row.coverage_url); } catch { continue; }
        if (url.protocol !== "https:") continue;
        const link = document.createElement("a");
        link.href = url.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = coverageChannels[row.coverage_channel] ?? "View coverage";
        const placement = document.createElement("p");
        placement.append(link);
        item.append(placement);
        if (row.coverage_channel === "website") {
          const snapshot = row.portal_coverage_snapshots;
          const stats = document.createElement("p");
          stats.textContent = snapshot
            ? `7-day views: ${formatter.format(snapshot.views_7d)} · 30-day views: ${formatter.format(snapshot.views_30d)} · Through ${snapshot.period_end}`
            : "Article views are unavailable.";
          item.append(stats);
        }
        list.append(item);
      }
    } catch {
      list.replaceChildren();
      status.textContent = "Could not load coverage. Reopen this view to try again.";
    }
  }

  async function loadReleases() {
    const load = ++releaseLoad;
    releaseForm.hidden = true;
    releaseAccess.textContent = "Loading approved artists…";
    void loadHistory();
    try {
      const { data, error } = await client.from("portal_organization_artists")
        .select("artist_id,portal_artists(name)").eq("organization_id", organization.id);
      if (load !== releaseLoad) return;
      if (error) throw error;
      const previous = artistSelect.value;
      const artists = data.filter(row => row.portal_artists?.name)
        .sort((a, b) => a.portal_artists.name.localeCompare(b.portal_artists.name));
      artistSelect.replaceChildren(...artists.map(row => new Option(row.portal_artists.name, row.artist_id)));
      if (artists.some(row => row.artist_id === previous)) artistSelect.value = previous;
      releaseAccess.textContent = !membership ? "Organization membership is required to submit."
        : artists.length ? "" : "Request artist access from Artist roster before submitting.";
      releaseForm.hidden = !membership || !artists.length;
    } catch {
      if (load === releaseLoad) releaseAccess.textContent = "Could not load approved artists. Reopen this view to retry.";
    }
  }

  if (membership) {
    onSubmit(releaseForm, async feedback => {
      const form = new FormData(releaseForm);
      const title = form.get("title").trim();
      if (!title) {
        feedback.textContent = "Enter a title.";
        return;
      }

      const embargo = form.get("embargo_until");
      const { error } = await client.from("portal_submissions").insert({
        organization_id: organization.id,
        artist_id: form.get("artist_id"),
        kind: form.get("kind"),
        purpose: form.get("purpose"),
        title,
        notes: form.get("notes").trim(),
        announcement_date: form.get("announcement_date") || null,
        release_or_event_date: form.get("release_or_event_date") || null,
        embargo_until: embargo ? new Date(embargo).toISOString() : null,
        listening_url: form.get("listening_url").trim() || null,
        press_materials_url: form.get("press_materials_url").trim() || null,
      });
      if (error) throw error;
      releaseForm.reset();
      feedback.textContent = "Submission saved for LaMezcla review.";
      await loadHistory();
    });
  }

  if (canEdit) {
    onSubmit(profile, async feedback => {
      const values = Object.fromEntries(fields.map(field => [field, profile.elements.namedItem(field).value.trim() || null]));
      if (!values.name) {
        feedback.textContent = "Enter a company name.";
        return;
      }
      const { data, error } = await client.from("portal_organizations").update(values)
        .eq("id", organization.id).select("name").single();
      if (error) throw error;
      summary.textContent = data.name;
      onNameChange?.(data.name);
      feedback.textContent = "Profile saved.";
    });
    onSubmit(request, async feedback => {
      const name = request.elements.namedItem("artist").value.trim();
      if (!name) {
        feedback.textContent = "Enter an artist name.";
        return;
      }
      const { error } = await client.from("portal_roster_requests").insert({
        organization_id: organization.id,
        proposed_artist_name: name,
        proof_url: request.elements.namedItem("proof").value.trim() || null,
      });
      if (error) throw error;
      request.reset();
      feedback.textContent = "Request sent to LaMezcla for review.";
      await loadRoster();
    });
  }

  void loadRoster().catch(() => {
    showList(rosterList, [], "Could not load approved artists.");
    showList(requestList, [], "Could not load roster requests.");
  });
  return panel;
}

function staffReviewQueue(client) {
  const queue = document.createElement("section");
  queue.className = "staff-queue";
  queue.innerHTML = `
    <h2>Staff review queue</h2>
    <label>Review status
      <select>
        <option value="">All statuses</option>
        <option value="submitted">Submitted</option>
        <option value="in_review">In review</option>
        <option value="needs_info">Needs info</option>
        <option value="reviewed">Reviewed</option>
        <option value="closed">Closed</option>
      </select>
    </label>
    <button type="button">Refresh queue</button>
    <p role="status"></p>
    <div data-queue-items></div>`;
  const filter = queue.querySelector("select");
  const feedback = queue.querySelector('[role="status"]');
  const items = queue.querySelector("[data-queue-items]");
  const refreshButton = queue.querySelector("button");
  const statuses = Array.from(filter.options).filter(option => option.value);
  for (const decision of [...editorialDecisions, ...campaignDecisions]) {
    filter.add(new Option(decisionLabels[decision], decision));
  }
  let requestNumber = 0;

  function reviewCard(row) {
    const card = document.createElement("details");
    const heading = document.createElement("summary");
    heading.textContent = `${row.title} · ${row.portal_artists?.name ?? "Artist"} · ${reviewStatusLabel(row.status)}`;
    card.append(heading);
    const details = document.createElement("dl");
    const embargo = row.embargo_until
      ? new Date(row.embargo_until).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) +
        " (" + Intl.DateTimeFormat().resolvedOptions().timeZone + ")"
      : null;
    for (const [label, value] of [
      ["Organization", row.portal_organizations?.name], ["Submission type", row.kind],
      ["Purpose", row.purpose === "editorial" ? "Editorial pitch" : "Paid campaign inquiry"],
      ["Announcement date", row.announcement_date], ["Release or event date", row.release_or_event_date],
      ["Embargo", embargo], ["Notes", row.notes], ["Partner update", row.partner_response],
    ]) {
      if (!value) continue;
      const term = document.createElement("dt");
      const definition = document.createElement("dd");
      term.textContent = label;
      definition.textContent = value;
      details.append(term, definition);
    }
    card.append(details);
    for (const [label, raw] of [["Private listening link", row.listening_url], ["Press materials", row.press_materials_url]]) {
      if (!raw) continue;
      let url;
      try { url = new URL(raw); } catch { continue; }
      if (url?.protocol !== "https:") continue;
      const link = document.createElement("a");
      link.href = url.href;
      link.rel = "noopener noreferrer";
      link.target = "_blank";
      link.textContent = label;
      card.append(link);
    }

    const form = document.createElement("form");
    form.innerHTML = `
      <label>Status <select name="status"></select></label>
      <div data-coverage-fields hidden>
        <label>Published on
          <select name="channel">
            <option value="">Select a placement</option>
            <option value="website">LaMezcla.com article</option>
            <option value="app">LaMezcla Music App placement</option>
          </select>
        </label>
        <label>Public coverage link <input name="coverage" type="url" maxlength="2048" pattern="https://.+"></label>
      </div>
      <label>Reply to partner <textarea name="reply" rows="3" maxlength="10000"></textarea></label>
      <button type="submit">Save review</button>
      <p role="status"></p>`;
    const select = form.elements.namedItem("status");
    const decisions = row.purpose === "editorial" ? editorialDecisions : campaignDecisions;
    select.replaceChildren(...statuses.map(option => new Option(option.text, option.value)),
      ...decisions.map(decision => new Option(decisionLabels[decision], decision)));
    select.value = row.status;
    const channel = form.elements.namedItem("channel");
    const coverage = form.elements.namedItem("coverage");
    channel.value = row.coverage_channel ?? "";
    coverage.value = row.coverage_url ?? "";
    function showCoverageFields() {
      const published = select.value === "published";
      form.querySelector("[data-coverage-fields]").hidden = !published;
      channel.disabled = coverage.disabled = !published;
      channel.required = coverage.required = published;
    }
    select.addEventListener("change", showCoverageFields);
    showCoverageFields();
    const reply = form.elements.namedItem("reply");
    reply.value = row.response_to_submitter ?? "";
    const save = form.querySelector("button");
    const message = form.querySelector('[role="status"]');
    form.addEventListener("submit", async event => {
      event.preventDefault();
      save.disabled = true;
      message.textContent = "Saving review…";
      try {
        const { data, error } = await client.from("portal_submissions")
          .update({
            status: select.value,
            response_to_submitter: reply.value.trim() || null,
            coverage_channel: select.value === "published" ? channel.value : null,
            coverage_url: select.value === "published" ? coverage.value.trim() : null,
          })
          .eq("id", row.id).eq("status", row.status)
          .select("status,response_to_submitter").maybeSingle();
        if (error) throw error;
        if (!data) {
          message.textContent = "This review changed since you opened it. Refresh the queue before saving.";
          return;
        }
        row.status = data.status;
        heading.textContent = `${row.title} · ${row.portal_artists?.name ?? "Artist"} · ${reviewStatusLabel(row.status)}`;
        message.textContent = "Review saved. The partner can see this update in their workspace.";
      } catch {
        message.textContent = "Could not save the review. Try again.";
      } finally {
        save.disabled = false;
      }
    });
    card.append(form);
    return card;
  }

  async function load() {
    const current = ++requestNumber;
    feedback.textContent = "Loading submissions…";
    refreshButton.disabled = true;
    try {
      let query = client.from("portal_submissions")
        .select("id,title,kind,purpose,status,response_to_submitter,partner_response,coverage_channel,coverage_url,notes,announcement_date,release_or_event_date,embargo_until,listening_url,press_materials_url,portal_artists(name),portal_organizations(name)")
        .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50);
      if (filter.value) query = query.eq("status", filter.value);
      const { data, error } = await query;
      if (current !== requestNumber) return;
      if (error) throw error;
      items.replaceChildren(...data.map(reviewCard));
      feedback.textContent = data.length ? `Showing ${data.length} recent submissions.` : "No submissions match this status.";
    } catch {
      if (current !== requestNumber) return;
      items.replaceChildren();
      feedback.textContent = "Could not load submissions.";
    } finally {
      if (current === requestNumber) refreshButton.disabled = false;
    }
  }

  filter.addEventListener("change", load);
  refreshButton.addEventListener("click", load);
  void load();
  return queue;
}

async function start() {
  if (!projectUrl || !publishableKey) {
    status.textContent = "The private test login is awaiting setup.";
    return;
  }

  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.120.0");
  const client = createClient(projectUrl, publishableKey);
  const redirectTo = new URL(window.location.pathname, window.location.origin).href;

  async function refresh() {
    const { data: { session } } = await client.auth.getSession();
    const metadata = session?.user.user_metadata;
    const personName = [metadata?.full_name, metadata?.name]
      .find(value => typeof value === "string" && value.trim())?.trim();
    const greet = name => {
      if (portalHeading) portalHeading.textContent = name ? `Welcome, ${name}` : "Welcome";
    };
    if (session) greet(personName);
    else if (portalHeading) portalHeading.textContent = "Artist & Label Login";
    login.hidden = Boolean(session);
    workspace.hidden = !session;
    const accountLine = document.querySelector("#account-line");
    if (accountLine) accountLine.hidden = !session;
    document.body.classList.toggle("signed-in", Boolean(session));
    status.textContent = "";
    document.querySelector("#account").textContent = session?.user.email ?? "";
    const list = document.querySelector("#organizations");
    list.replaceChildren();
    workspace.querySelector(".staff-queue")?.remove();
    if (!session) return;

    const [{ data, error }, memberships, staff] = await Promise.all([
      client.from("portal_organizations").select("id,name,kind,website_url,logo_url,press_email").order("name"),
      client.from("portal_organization_members").select("organization_id,role"),
      client.from("portal_staff").select("user_id").maybeSingle(),
    ]);
    if (error || memberships.error) {
      status.textContent = "Signed in. Organization access is temporarily unavailable.";
      return;
    }

    const assigned = data.filter(organization => memberships.data.some(entry => entry.organization_id === organization.id));
    const singleOrganization = assigned.length === 1;
    if (singleOrganization) greet(assigned[0].name);
    for (const organization of assigned) {
      const item = document.createElement("li");
      const membership = memberships.data.find(entry => entry.organization_id === organization.id);
      if (!membership) continue;
      item.append(organizationPanel(client, organization, membership, singleOrganization ? greet : undefined));
      list.append(item);
    }
    if (staff.data) signOut.before(staffReviewQueue(client));
    if (staff.error) status.textContent = "Could not verify staff access.";
    else if (!list.children.length && !staff.data) status.textContent = "No organization workspace has been assigned to this account.";
  }

  login.addEventListener("submit", async event => {
    event.preventDefault();
    const button = login.querySelector("button");
    button.disabled = true;
    status.textContent = "Sending sign-in link…";
    try {
      await client.auth.signInWithOtp({
        email: document.querySelector("#email").value.trim(),
        options: { shouldCreateUser: false, emailRedirectTo: redirectTo },
      });
      status.textContent = "If this address has been invited, check your inbox for a sign-in link.";
    } catch {
      status.textContent = "Sign-in is temporarily unavailable. Try again in a moment.";
    } finally {
      button.disabled = false;
    }
  });

  signOut.addEventListener("click", async () => {
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) {
      status.textContent = "Could not sign out. Please try again.";
      return;
    }
    await refresh();
  });

  await refresh();
}

start().catch(() => {
  status.textContent = "Sign-in is temporarily unavailable.";
});
