const searchInput = document.querySelector("#searchInput");
const categoriesElement = document.querySelector("#categories");
const toolGrid = document.querySelector("#toolGrid");
const toolCount = document.querySelector("#toolCount");
const emptyState = document.querySelector("#emptyState");
const errorState = document.querySelector("#errorState");
const errorMessage = document.querySelector("#errorMessage");
const retryButton = document.querySelector("#retryButton");
const configuredApiUrl = typeof window.UTILITYHUB_API_BASE_URL === "string"
  ? window.UTILITYHUB_API_BASE_URL.trim().replace(/\/+$/, "")
  : "";

let tools = [];
let selectedCategory = "All tools";

const themeNames = new Set(["green", "red", "blue", "purple", "orange", "black"]);

function isSafeToolUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function createCategoryButton(category) {
  const button = document.createElement("button");
  button.className = "category-chip";
  button.type = "button";
  button.textContent = category;
  button.setAttribute("aria-pressed", String(category === selectedCategory));
  button.addEventListener("click", () => {
    selectedCategory = category;
    renderCategories();
    renderTools();
  });
  return button;
}

function renderCategories() {
  const categories = ["All tools", ...new Set(tools.map((tool) => tool.category).filter(Boolean))];
  categoriesElement.replaceChildren(...categories.map(createCategoryButton));
}

function createToolCard(tool) {
  const card = document.createElement("article");
  card.className = "tool-card";
  const theme = typeof tool.theme === "string" ? tool.theme.toLowerCase() : "";
  card.classList.add(`theme-${themeNames.has(theme) ? theme : "green"}`);

  const cardTop = document.createElement("div");
  cardTop.className = "card-top";

  const icon = document.createElement("span");
  icon.className = "tool-icon";
  icon.textContent = tool.icon || "✦";
  icon.setAttribute("aria-hidden", "true");
  cardTop.append(icon);

  if (tool.category) {
    const category = document.createElement("span");
    category.className = "card-category";
    category.textContent = tool.category;
    cardTop.append(category);
  }

  const title = document.createElement("h3");
  title.className = "tool-title";
  title.textContent = tool.name || "Untitled tool";

  const description = document.createElement("p");
  description.className = "tool-description";
  description.textContent = tool.description || "Open this utility to get started.";

  const cardFooter = document.createElement("div");
  cardFooter.className = "card-footer";

  if (tool.owner) {
    const owner = document.createElement("span");
    owner.className = "tool-owner";
    owner.textContent = tool.owner;
    cardFooter.append(owner);
  } else {
    cardFooter.append(document.createElement("span"));
  }

  if (isSafeToolUrl(tool.url)) {
    const link = document.createElement("a");
    link.className = "open-link";
    link.href = tool.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", `Open ${tool.name || "tool"} in a new tab`);
    link.innerHTML = 'Open tool <span aria-hidden="true">↗</span>';
    cardFooter.append(link);
  } else {
    const unavailable = document.createElement("span");
    unavailable.className = "unavailable-label";
    unavailable.textContent = "Link unavailable";
    cardFooter.append(unavailable);
  }

  card.append(cardTop, title, description, cardFooter);
  return card;
}

function renderTools() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const filteredTools = tools.filter((tool) => {
    const matchesCategory = selectedCategory === "All tools" || tool.category === selectedCategory;
    const searchableText = [tool.name, tool.description, tool.category, tool.owner]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase();
    return matchesCategory && searchableText.includes(query);
  });

  toolGrid.replaceChildren(...filteredTools.map(createToolCard));
  toolGrid.hidden = false;
  emptyState.hidden = filteredTools.length > 0;
  toolCount.textContent = `${filteredTools.length} ${filteredTools.length === 1 ? "tool" : "tools"}`;
}

async function loadTools() {
  toolGrid.setAttribute("aria-busy", "true");
  toolGrid.hidden = true;
  emptyState.hidden = true;
  errorState.hidden = true;
  toolCount.textContent = "Loading tools…";

  try {
    const response = await fetch(`${configuredApiUrl}/api/tools`, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(`The tools service returned ${response.status}.`);
    }

    const data = await response.json();
    if (!data || !Array.isArray(data.tools)) {
      throw new Error("The tools service returned an unexpected response.");
    }

    tools = data.tools.filter((tool) => tool && typeof tool === "object");
    if (!tools.some((tool) => tool.category === selectedCategory)) {
      selectedCategory = "All tools";
    }
    renderCategories();
    renderTools();
  } catch (error) {
    toolGrid.hidden = true;
    errorState.hidden = false;
    toolCount.textContent = "Unable to load";
    errorMessage.textContent = error instanceof Error
      ? error.message
      : "Please check your connection and try again.";
  } finally {
    toolGrid.setAttribute("aria-busy", "false");
  }
}

searchInput.addEventListener("input", renderTools);
retryButton.addEventListener("click", loadTools);
document.querySelector("#footerYear").textContent = new Date().getFullYear();

loadTools();
