const login = document.querySelector("#login");
const workspace = document.querySelector("#workspace");
const status = document.querySelector("#status");
const signOut = document.querySelector("#logout");
const projectUrl = document.querySelector('[name="portal-supabase-url"]').content;
const publishableKey = document.querySelector('[name="portal-supabase-publishable-key"]').content;

function organizationPanel(client, organization, membership) {
  const panel = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = organization.name;
  panel.append(summary);

  const content = document.createElement("div");
  content.innerHTML = `
    <div class="workspace-layout">
      <nav aria-label="Workspace views">
        <button type="button" data-view="overview" aria-current="page">Overview</button>
        <button type="button" data-view="profile">Organization profile</button>
        <button type="button" data-view="roster">Artist roster</button>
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

  panel.addEventListener("toggle", () => {
    if (panel.open) loadRoster().catch(() => {
      showList(rosterList, [], "Could not load approved artists.");
      showList(requestList, [], "Could not load roster requests.");
    });
  });
  return panel;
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
    login.hidden = Boolean(session);
    workspace.hidden = !session;
    document.body.classList.toggle("signed-in", Boolean(session));
    status.textContent = "";
    document.querySelector("#account").textContent = session?.user.email ?? "";
    const list = document.querySelector("#organizations");
    list.replaceChildren();
    if (!session) return;

    const [{ data, error }, memberships] = await Promise.all([
      client.from("portal_organizations").select("id,name,kind,website_url,logo_url,press_email").order("name"),
      client.from("portal_organization_members").select("organization_id,role"),
    ]);
    if (error || memberships.error) {
      status.textContent = "Signed in. Organization access is temporarily unavailable.";
      return;
    }

    for (const organization of data) {
      const item = document.createElement("li");
      const membership = memberships.data.find(entry => entry.organization_id === organization.id);
      item.append(organizationPanel(client, organization, membership));
      list.append(item);
    }
    if (data.length === 1) list.querySelector("details").open = true;
    if (!data.length) status.textContent = "No organization workspace has been assigned to this account.";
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
