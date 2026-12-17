/*
 * /submissions/: the state field follows the country. Countries listed here
 * get a list of their states or provinces; every other country gets a text
 * box. The field not in use is disabled, so it is neither required nor sent.
 */
(function () {
  const country = document.getElementById("sub-country");
  const list = document.getElementById("sub-state");
  const box = document.getElementById("sub-region");
  const label = document.querySelector("[data-state-label]");
  if (!country || !list || !box || !label) return;

  const REGIONS = {
    US: ["State", [
      "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware",
      "District of Columbia", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas",
      "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi",
      "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico", "New York",
      "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Puerto Rico",
      "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia",
      "Washington", "West Virginia", "Wisconsin", "Wyoming",
    ]],
    CA: ["Province", [
      "Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador",
      "Northwest Territories", "Nova Scotia", "Nunavut", "Ontario", "Prince Edward Island", "Quebec",
      "Saskatchewan", "Yukon",
    ]],
    GB: ["Nation", ["England", "Northern Ireland", "Scotland", "Wales"]],
    AU: ["State", [
      "Australian Capital Territory", "New South Wales", "Northern Territory", "Queensland", "South Australia",
      "Tasmania", "Victoria", "Western Australia",
    ]],
  };

  function sync() {
    const [name, regions] = REGIONS[country.value] || [country.value ? "State or province" : "State", null];
    const useBox = !!country.value && !regions;
    label.textContent = name;
    label.htmlFor = useBox ? box.id : list.id;
    list.replaceChildren(new Option(country.value ? "Choose one" : "Choose a country first", ""),
      ...(regions || []).map((r) => new Option(r, r)));
    list.disabled = !regions;
    list.hidden = useBox;
    box.disabled = !useBox;
    box.hidden = !useBox;
    box.value = "";
  }

  country.addEventListener("change", sync);
  // A browser can restore the country on Back without firing change
  window.addEventListener("pageshow", () => { if (country.value && list.disabled && box.disabled) sync(); });
})();
