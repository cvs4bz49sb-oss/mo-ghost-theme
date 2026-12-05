/*
 * Author, 2027: art for an author with no portrait (Ian, Dec 5). About 413 of
 * some 2,900 authors have a portrait (author-portraits.json, drawn by
 * lib/tfr-portrait.js); the rest get a public-domain work chosen by RULE, not
 * by hand:
 *
 *   1. The century, from the room's Century fact (the later of a range).
 *      To the 6th century, East and West alike: fathers (the early church).
 *   2. After that, East or West. Greek, Eastern, Byzantine, Syriac or Coptic
 *      in the room's Tradition fact, or a Greek or Eastern Fathers shelf in
 *      its crumbs, is east.
 *   3. The West by century: medieval (7th to 15th); reformation (16th);
 *      after (17th and 18th); modern (19th on).
 *   4. Within a set, the same author always gets the same work (a hash of
 *      the name), so a page never changes between visits.
 *
 * Whole works only, never a detail; real color, never tinted; each webp under
 * 300 KB, with its museum, accession number, page and license recorded in
 * `src` and shown in the caption. Thirty works from the open-access
 * collections of the Art Institute of Chicago and the Metropolitan Museum
 * (Ian approved the set, Dec 5), plus the three seeds below.
 *
 * Loaded deferred inside {{#> flip/new}} on custom-faith-author.hbs. Does
 * nothing unless <html> carries flip-2027.
 */
(function () {
  "use strict";

  if (!document.documentElement.classList.contains("flip-2027")) return;
  // Each work's versioned address comes from the template ({{asset}}).
  const base = document.querySelector("[data-fx-author-art]");
  if (!base) return;

  // Every work: file, size, alt, caption (shown) and source (recorded).
  const ART = {
    "gregory-author": {
      w: 843, h: 1189,
      alt: "A twelfth-century manuscript painting of Saint Gregory writing at a lectern. A painted border with roundels at the corners frames him.",
      cap: "Saint Gregory as Author, Weingarten Abbey, 1188/1200. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago (as recorded on the TFR system sheet, Dec 4)",
    },
    "hours-leaf": {
      w: 900, h: 1279,
      alt: "A text leaf from a fifteenth-century Book of Hours: Latin in black and red, a large blue initial D filled with flowers, and painted borders of vines and beasts.",
      cap: "Text leaf from a Book of Hours, c. 1430. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago (as recorded on the TFR Today mockup, Dec 4)",
    },
    "durer-landauer-trinity": {
      w: 900, h: 985,
      alt: "Dürer’s altarpiece of the Adoration of the Trinity. The Father holds the crucified Son beneath the dove of the Spirit, and the company of heaven and earth kneels around them.",
      cap: "Albrecht Dürer, The Adoration of the Trinity (the Landauer Altarpiece), 1511. Kunsthistorisches Museum, Vienna.",
      src: "Kunsthistorisches Museum, Vienna (as recorded on the TFR Topics mockup, Dec 4)",
    },
    "met-464014-deesis": {
      w: 517, h: 625,
      alt: "An ivory icon of Christ standing between the Virgin and John the Baptist, who turn toward him in prayer. Two small busts look down from the top corners.",
      cap: "Byzantine, Icon with the Deesis, mid-900s. The Metropolitan Museum of Art, public domain.",
      src: "The Metropolitan Museum of Art, 17.190.133, https://www.metmuseum.org/art/collection/search/464014. License: public domain (Open Access, CC0).",
    },
    "met-831188-hodegetria": {
      w: 464, h: 624,
      alt: "A painted icon of the Virgin in a dark red mantle holding the Christ Child, who is dressed in red.",
      cap: "Byzantine or Crusader, Icon of the Virgin and Child, Hodegetria variant, 13th century. The Metropolitan Museum of Art, public domain.",
      src: "The Metropolitan Museum of Art, 2020.401, https://www.metmuseum.org/art/collection/search/831188. License: public domain (Open Access, CC0).",
    },
    "met-477499-jaharis-lectionary": {
      w: 600, h: 450,
      alt: "A Byzantine Gospel lectionary lying open. Two columns of Greek script fill the left page and a small painted scene heads the right.",
      cap: "Byzantine, Jaharis Byzantine Lectionary, about 1100. The Metropolitan Museum of Art, public domain.",
      src: "The Metropolitan Museum of Art, 2007.286, https://www.metmuseum.org/art/collection/search/477499. License: public domain (Open Access, CC0).",
    },
    "met-446861-armenian-gospel": {
      w: 497, h: 624,
      alt: "A small Armenian Gospel book standing closed. Its silver cover is worked with a scene in relief and set with green and blue stones.",
      cap: "Armenian Gospel with Silver Cover. Manuscript 13th century, cover dated 1691. The Metropolitan Museum of Art, public domain.",
      src: "The Metropolitan Museum of Art, 16.99, https://www.metmuseum.org/art/collection/search/446861. License: public domain (Open Access, CC0).",
    },
    "aic-82511-cretan-icon": {
      w: 843, h: 1053,
      alt: "A gold-ground icon in a gilded frame. The Virgin, in a dark red robe, holds the Christ Child cheek to cheek.",
      cap: "Cretan, Icon with the Virgin and Child, about 1500. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1954.1359, https://www.artic.edu/artworks/82511. License: public domain (CC0).",
    },
    "met-465929-gold-glass-christ": {
      w: 600, h: 521,
      alt: "A dark blue glass medallion. A gold figure of Christ holds a staff among small gold shapes. Its edge is chipped.",
      cap: "Roman or Byzantine, Gold Glass Medallion with Christ as a Miracle Worker, 300–500. The Metropolitan Museum of Art, public domain.",
      src: "The Metropolitan Museum of Art, 18.145.8, https://www.metmuseum.org/art/collection/search/465929. License: public domain (Open Access, CC0).",
    },
    "met-463989-gold-glass-mother-child": {
      w: 523, h: 624,
      alt: "A gold glass medallion in a gold frame with a loop for hanging. A mother and her small son are drawn in gold on deep blue.",
      cap: "Roman, Gold Glass Medallion with a Mother and Child, early 4th century. The Metropolitan Museum of Art, public domain.",
      src: "The Metropolitan Museum of Art, 17.190.109a, https://www.metmuseum.org/art/collection/search/463989. License: public domain (Open Access, CC0).",
    },
    "met-464317-pyxis-loaves": {
      w: 468, h: 624,
      alt: "A round ivory box carved all around with standing figures in a scene of Christ multiplying the loaves.",
      cap: "Byzantine, Circular Box (Pyxis) with the Miracle of Christ’s Multiplication of the Loaves, 6th century. The Metropolitan Museum of Art, public domain.",
      src: "The Metropolitan Museum of Art, 17.190.34a, b, https://www.metmuseum.org/art/collection/search/464317. License: public domain (Open Access, CC0).",
    },
    "met-464499-pyxis-tomb": {
      w: 599, h: 609,
      alt: "A round ivory box with a metal hasp. Its side is carved with an arched shrine and the women who came to the tomb.",
      cap: "Byzantine, Circular Box (Pyxis) with the Women at Jesus’ Tomb, 500s. The Metropolitan Museum of Art, public domain.",
      src: "The Metropolitan Museum of Art, 17.190.57a, b, https://www.metmuseum.org/art/collection/search/464499. License: public domain (Open Access, CC0).",
    },
    "met-468346-antioch-chalice": {
      w: 500, h: 625,
      alt: "A silver cup on a short foot. Its bowl is an openwork of vines and grapes with small seated figures among them.",
      cap: "Byzantine, The Antioch “Chalice”, 500–550. The Metropolitan Museum of Art, public domain.",
      src: "The Metropolitan Museum of Art, 50.4, https://www.metmuseum.org/art/collection/search/468346. License: public domain (Open Access, CC0).",
    },
    "met-466113-flask-magi": {
      w: 492, h: 625,
      alt: "A tall slender silver flask with a long neck and a flared mouth. Its body is worked in relief with the visit of the Magi.",
      cap: "Byzantine, Flask with the Adoration of the Magi, 500s. The Metropolitan Museum of Art, public domain.",
      src: "The Metropolitan Museum of Art, 1984.196, https://www.metmuseum.org/art/collection/search/466113. License: public domain (Open Access, CC0).",
    },
    "aic-46253-limoges-casket": {
      w: 843, h: 840,
      alt: "A house-shaped reliquary of gilt copper and blue enamel on four short feet, with standing figures under its roof and a crest of knobs along the ridge.",
      cap: "French, Limoges, Reliquary Casket, about 1200. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1943.72, https://www.artic.edu/artworks/46253. License: public domain (CC0).",
    },
    "aic-46230-leon-casket": {
      w: 843, h: 632,
      alt: "A silver-covered chest with a sloping lid. Its sides are worked in low relief with rows of small scenes.",
      cap: "León, Spain, Reliquary Casket of Saints Adrian and Natalia, 1100–50. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1943.65, https://www.artic.edu/artworks/46230. License: public domain (CC0).",
    },
    "aic-71519-hours-visitation": {
      w: 843, h: 1185,
      alt: "A Book of Hours page with a painted scene of Mary greeting Elizabeth in a garden, above a red and blue initial and a border of gold leaves and flowers.",
      cap: "Master of the Privileges of Ghent and Flanders, The Visitation, from a Book of Hours, about 1440–45. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1915.538, https://www.artic.edu/artworks/71519. License: public domain (CC0).",
    },
    "aic-11056-durer-calvary": {
      w: 843, h: 1224,
      alt: "Dürer’s woodcut of the crucifixion. Christ and the two thieves hang above a crowd of soldiers, riders and mourners.",
      cap: "Albrecht Dürer, Calvary, about 1503–04. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1959.527, https://www.artic.edu/artworks/11056. License: public domain (CC0).",
    },
    "aic-15233-galle-resurrection": {
      w: 843, h: 1191,
      alt: "An engraving of the risen Christ rising above the tomb in light while the guards sleep below and the women approach.",
      cap: "Philip Galle, after Pieter Bruegel the Elder, The Resurrection, about 1580. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1962.805, https://www.artic.edu/artworks/15233. License: public domain (CC0).",
    },
    "aic-106568-leyden-baptism": {
      w: 843, h: 653,
      alt: "An engraving of a crowd on the bank of the Jordan watching John baptize Christ in the river. Two figures stand in the foreground.",
      cap: "Lucas van Leyden, The Baptism of Christ in the River Jordan, about 1510. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1938.1572, https://www.artic.edu/artworks/106568. License: public domain (CC0).",
    },
    "aic-59856-cranach-crucifixion": {
      w: 843, h: 1239,
      alt: "Cranach’s painting of Christ on the cross between the two thieves above a crowd of soldiers on horseback and the mourning women.",
      cap: "Lucas Cranach the Elder, The Crucifixion, 1538. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1947.62, https://www.artic.edu/artworks/59856. License: public domain (CC0).",
    },
    "aic-132183-holbein-bible": {
      w: 843, h: 1206,
      alt: "A leaf of a German Bible printed in two columns of blackletter type. A small woodcut is set into the text.",
      cap: "After Hans Holbein the Younger, Illustration from a German Bible, 1534. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1938.88.38, https://www.artic.edu/artworks/132183. License: public domain (CC0).",
    },
    "aic-43211-de-witte-oude-kerk": {
      w: 843, h: 1060,
      alt: "A painting of a whitewashed Dutch church. Light falls between tall columns onto worshipers, a pulpit and a man in the foreground.",
      cap: "Emanuel de Witte, Interior of the Oude Kerk, Delft, about 1680. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1941.1038, https://www.artic.edu/artworks/43211. License: public domain (CC0).",
    },
    "aic-80077-three-crosses": {
      w: 843, h: 718,
      alt: "Rembrandt’s drypoint of the crucifixion. A shaft of light falls on Christ and the crowd below while darkness closes in at the sides.",
      cap: "Rembrandt van Rijn, Christ Crucified between the Two Thieves (The Three Crosses), 1653. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1954.9, https://www.artic.edu/artworks/80077. License: public domain (CC0).",
    },
    "aic-13094-hundred-guilder": {
      w: 843, h: 605,
      alt: "Rembrandt’s etching of Christ preaching and healing, with the sick brought to him on one side and onlookers on the other.",
      cap: "Rembrandt van Rijn, The Hundred Guilder Print, about 1648. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1924.617, https://www.artic.edu/artworks/13094. License: public domain (CC0).",
    },
    "aic-18616-hollar-lambeth": {
      w: 843, h: 473,
      alt: "Hollar’s engraving of the Thames. Boats lie at the landing below Lambeth Palace and the far bank runs along the horizon.",
      cap: "Wenceslaus Hollar, View of Lambeth Palace from the River at Whitehall Stairs, 1643/44. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1925.1516, https://www.artic.edu/artworks/18616. License: public domain (CC0).",
    },
    "aic-18609-hollar-london": {
      w: 843, h: 470,
      alt: "Hollar’s etching of London across the Thames. Boats are on the water and a row of houses lines the near bank.",
      cap: "Wenceslaus Hollar, London Viewed from the Thames River at Milford Stairs below Arundel House, 1643/44. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1925.1514, https://www.artic.edu/artworks/18609. License: public domain (CC0).",
    },
    "aic-87643-tanner-tomb": {
      w: 843, h: 1031,
      alt: "Tanner’s painting of Peter and John at the empty tomb. Light from within falls on their faces in the dark.",
      cap: "Henry Ossawa Tanner, The Two Disciples at the Tomb, about 1906. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1906.300, https://www.artic.edu/artworks/87643. License: public domain (CC0).",
    },
    "aic-9-neal-st-marks": {
      w: 843, h: 979,
      alt: "A painting in its gilt frame of the dim interior of St. Mark’s in Venice. A screen and crucifix stand before the choir.",
      cap: "David Dalhoff Neal, Interior of St. Mark’s, Venice, 1869. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1887.232, https://www.artic.edu/artworks/9. License: public domain (CC0).",
    },
    "aic-36532-bosboom-church": {
      w: 843, h: 1096,
      alt: "A watercolor of a tall whitewashed church with round arches. A few small figures stand in the light of the nave.",
      cap: "Johannes Bosboom, Church Interior, 19th century. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1939.2243, https://www.artic.edu/artworks/36532. License: public domain (CC0).",
    },
    "aic-118101-speier": {
      w: 843, h: 1195,
      alt: "A lithograph of the long nave of Speyer Cathedral with its round arches, and small figures walking on the floor.",
      cap: "Charles-Claude Bachelier, Interior of the Cathedral of Speier, 1844. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1960.608, https://www.artic.edu/artworks/118101. License: public domain (CC0).",
    },
    "aic-50206-turner-church": {
      w: 843, h: 577,
      alt: "Turner’s brown-toned etching of a church interior seen through dark arches.",
      cap: "Joseph Mallord William Turner, Interior of a Church, from Liber Studiorum, 1816. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1927.5606, https://www.artic.edu/artworks/50206. License: public domain (CC0).",
    },
    "aic-20062-cameron-venice": {
      w: 843, h: 1195,
      alt: "Cameron’s etching of a dark Venetian church with a few figures near a lit altar.",
      cap: "David Young Cameron, Church Interior, Venice, 1896. Art Institute of Chicago, public domain.",
      src: "Art Institute of Chicago, 1934.660, https://www.artic.edu/artworks/20062. License: public domain (CC0).",
    },
  };
  const SETS = {
    east: ["met-464014-deesis", "met-831188-hodegetria", "met-477499-jaharis-lectionary", "met-446861-armenian-gospel", "aic-82511-cretan-icon"],
    fathers: ["met-465929-gold-glass-christ", "met-463989-gold-glass-mother-child", "met-464317-pyxis-loaves", "met-464499-pyxis-tomb", "met-468346-antioch-chalice", "met-466113-flask-magi"],
    medieval: ["gregory-author", "hours-leaf", "aic-46253-limoges-casket", "aic-46230-leon-casket", "aic-71519-hours-visitation"],
    reformation: ["durer-landauer-trinity", "aic-11056-durer-calvary", "aic-15233-galle-resurrection", "aic-106568-leyden-baptism", "aic-59856-cranach-crucifixion", "aic-132183-holbein-bible"],
    after: ["aic-43211-de-witte-oude-kerk", "aic-80077-three-crosses", "aic-13094-hundred-guilder", "aic-18616-hollar-lambeth", "aic-18609-hollar-london"],
    modern: ["aic-87643-tanner-tomb", "aic-9-neal-st-marks", "aic-36532-bosboom-church", "aic-118101-speier", "aic-50206-turner-church", "aic-20062-cameron-venice"],
  };

  function fact(name) {
    const dts = document.querySelectorAll(".rx-profile dt, .ah-facts dt");
    for (const dt of dts) {
      if (dt.textContent.trim().toLowerCase() === name && dt.nextElementSibling) return dt.nextElementSibling.textContent.trim();
    }
    return "";
  }
  function century() {
    const prof = document.querySelector(".rx-profile");
    const text = prof ? prof.textContent : "";
    const m = text.match(/(\d{1,2})(?:st|nd|rd|th)(?:\s*[–-]\s*(\d{1,2})(?:st|nd|rd|th))?\s*Century/i);
    if (m) return +(m[2] || m[1]);
    const y = text.match(/\b(\d{3,4})\b/g);
    return y ? Math.ceil(+y[y.length - 1] / 100) : 0;
  }
  function setFor() {
    const trad = fact("tradition");
    const crumbs = (document.querySelector("main.research-room > .crumbs") || {}).textContent || "";
    const c = century();
    if (c && c <= 6) return "fathers";
    if (/greek|eastern|byzantine|syriac|coptic|orthodox|oriental/i.test(trad + " " + crumbs)) return "east";
    if (!c) return "";
    if (c <= 15) return "medieval";
    if (c === 16) return "reformation";
    if (c <= 18) return "after";
    return "modern";
  }
  function pick(list, name) {
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return list[h % list.length];
  }

  function paint(fig) {
    if (fig.dataset.fxArt || fig.querySelector("img:not([hidden])")) return true;
    const set = setFor();
    const list = SETS[set] || [];
    if (!list.length) return !!set;
    const key = pick(list, fig.getAttribute("data-name") || document.title);
    const a = ART[key];
    const holder = document.createElement("span");
    holder.className = "tfr-por fx-author-art";
    const img = document.createElement("img");
    const url = base.getAttribute(`data-art-${key}`);
    if (!url) return true;
    img.src = url;
    img.width = a.w;
    img.height = a.h;
    img.alt = a.alt;
    img.decoding = "async";
    holder.appendChild(img);
    const cap = document.createElement("figcaption");
    cap.className = "tfr-por-credit fx-author-art-cap";
    cap.textContent = a.cap;
    fig.replaceChildren(holder, cap);
    fig.dataset.fxArt = key;
    return true;
  }

  // The room and its portrait arrive after the page; the portrait library
  // fills a figure with a real portrait when there is one, so wait for it.
  let tries = 0;
  const timer = window.setInterval(() => {
    tries += 1;
    const fig = document.querySelector("main.research-room > .ah-portrait");
    const ready = fig && document.querySelector(".rx-profile") && tries >= 6;
    if ((ready && paint(fig)) || tries > 40) window.clearInterval(timer);
  }, 250);
})();
