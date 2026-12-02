const login = document.querySelector("#login");
const workspace = document.querySelector("#workspace");
const status = document.querySelector("#status");
const signOut = document.querySelector("#logout");
const projectUrl = document.querySelector('[name="portal-supabase-url"]').content;
const publishableKey = document.querySelector('[name="portal-supabase-publishable-key"]').content;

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
    status.textContent = "";
    document.querySelector("#account").textContent = session?.user.email ?? "";
    const list = document.querySelector("#organizations");
    list.replaceChildren();
    if (!session) return;

    const { data, error } = await client.from("portal_organizations").select("id,name").order("name");
    if (error) {
      status.textContent = "Signed in. Organization access is temporarily unavailable.";
      return;
    }

    for (const organization of data) {
      const item = document.createElement("li");
      item.textContent = organization.name;
      list.append(item);
    }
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
