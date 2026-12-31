// Built-in pairing guide, matching the iOS WinePairing rules.
export const categories = [
  { id: 'any', label: 'Any meal' },
  { id: 'meat', label: 'Meat' },
  { id: 'poultry', label: 'Poultry' },
  { id: 'seafood', label: 'Seafood' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'cheese', label: 'Cheese' },
  { id: 'dessert', label: 'Dessert' },
];
const rules = [
  {
    "keywords": [
      "pinot noir",
      "bourgogne rouge",
      "burgundy"
    ],
    "dishes": [
      {
        "dish": "Herb-Crusted Lamb",
        "meal": "meat",
        "reason": "Silky red fruit and light tannin lift rosemary and roasted lamb."
      },
      {
        "dish": "Roast Duck with Cherries",
        "meal": "poultry",
        "reason": "Bright acidity cuts rich duck while the cherry notes echo the wine."
      },
      {
        "dish": "Mushroom Risotto",
        "meal": "vegetarian",
        "reason": "Earthy forest-floor notes meet savory mushrooms."
      },
      {
        "dish": "Seared Salmon",
        "meal": "seafood",
        "reason": "A light red that won't overpower an oily fish."
      },
      {
        "dish": "Gruyère & Comté",
        "meal": "cheese",
        "reason": "Nutty alpine cheeses love Pinot's soft fruit."
      }
    ]
  },
  {
    "keywords": [
      "cabernet",
      "bordeaux",
      "médoc",
      "medoc",
      "pauillac"
    ],
    "dishes": [
      {
        "dish": "Grilled Ribeye",
        "meal": "meat",
        "reason": "Firm tannin softens against a well-marbled steak."
      },
      {
        "dish": "Braised Short Ribs",
        "meal": "meat",
        "reason": "Dark fruit stands up to slow-cooked, savory beef."
      },
      {
        "dish": "Portobello Steaks",
        "meal": "vegetarian",
        "reason": "Meaty mushrooms match the wine's structure."
      },
      {
        "dish": "Aged Cheddar",
        "meal": "cheese",
        "reason": "Sharp, crystalline cheese tames bold tannin."
      }
    ]
  },
  {
    "keywords": [
      "merlot",
      "saint-émilion",
      "pomerol"
    ],
    "dishes": [
      {
        "dish": "Pork Tenderloin",
        "meal": "meat",
        "reason": "Plush plum fruit flatters lean, tender pork."
      },
      {
        "dish": "Roast Chicken with Thyme",
        "meal": "poultry",
        "reason": "Soft tannin keeps a roast bird juicy on the palate."
      },
      {
        "dish": "Eggplant Parmesan",
        "meal": "vegetarian",
        "reason": "Round fruit balances tomato and baked cheese."
      }
    ]
  },
  {
    "keywords": [
      "syrah",
      "shiraz",
      "rhône",
      "rhone",
      "côtes du rhône"
    ],
    "dishes": [
      {
        "dish": "Smoky BBQ Ribs",
        "meal": "meat",
        "reason": "Peppery spice and dark fruit love smoke and char."
      },
      {
        "dish": "Lamb Merguez",
        "meal": "meat",
        "reason": "Spiced sausage meets the wine's black-pepper notes."
      },
      {
        "dish": "Grilled Vegetables with Harissa",
        "meal": "vegetarian",
        "reason": "Smoky spice mirrors the grape's savory side."
      }
    ]
  },
  {
    "keywords": [
      "malbec",
      "mendoza"
    ],
    "dishes": [
      {
        "dish": "Steak with Chimichurri",
        "meal": "meat",
        "reason": "Argentina's classic: juicy beef, herby sauce, ripe Malbec."
      },
      {
        "dish": "Beef Empanadas",
        "meal": "meat",
        "reason": "Plummy fruit pairs with spiced, savory filling."
      },
      {
        "dish": "Black Bean Tacos",
        "meal": "vegetarian",
        "reason": "Dark fruit and soft tannin suit smoky beans."
      }
    ]
  },
  {
    "keywords": [
      "nebbiolo",
      "barolo",
      "barbaresco"
    ],
    "dishes": [
      {
        "dish": "Truffle Tagliatelle",
        "meal": "vegetarian",
        "reason": "Piedmont's pairing: earthy truffle and rose-scented Nebbiolo."
      },
      {
        "dish": "Braised Beef in Barolo",
        "meal": "meat",
        "reason": "High acid and tannin melt into slow-braised beef."
      },
      {
        "dish": "Parmigiano-Reggiano",
        "meal": "cheese",
        "reason": "Aged, savory cheese softens grippy tannin."
      }
    ]
  },
  {
    "keywords": [
      "sangiovese",
      "chianti",
      "brunello",
      "tuscany",
      "toscana"
    ],
    "dishes": [
      {
        "dish": "Pasta Bolognese",
        "meal": "meat",
        "reason": "Tomato-friendly acidity was made for ragù."
      },
      {
        "dish": "Margherita Pizza",
        "meal": "vegetarian",
        "reason": "Bright cherry fruit and acid match tomato and basil."
      },
      {
        "dish": "Pecorino Toscano",
        "meal": "cheese",
        "reason": "A local cheese for a local wine."
      }
    ]
  },
  {
    "keywords": [
      "tempranillo",
      "rioja",
      "ribera"
    ],
    "dishes": [
      {
        "dish": "Chorizo & Manchego Board",
        "meal": "cheese",
        "reason": "Spanish classics with vanilla-touched Tempranillo."
      },
      {
        "dish": "Roast Lamb Chops",
        "meal": "meat",
        "reason": "Savory leather and red fruit suit lamb."
      },
      {
        "dish": "Patatas Bravas",
        "meal": "vegetarian",
        "reason": "Smoky paprika and soft tannin."
      }
    ]
  },
  {
    "keywords": [
      "zinfandel",
      "primitivo"
    ],
    "dishes": [
      {
        "dish": "Pulled Pork Sandwich",
        "meal": "meat",
        "reason": "Jammy fruit loves sweet-smoky barbecue."
      },
      {
        "dish": "Pepperoni Pizza",
        "meal": "meat",
        "reason": "Ripe fruit balances spicy cured meat."
      }
    ]
  },
  {
    "keywords": [
      "chablis"
    ],
    "dishes": [
      {
        "dish": "Roast Chicken with Lemon",
        "meal": "poultry",
        "reason": "Crisp minerality cuts the richness of a golden roast bird."
      },
      {
        "dish": "Oysters on the Half Shell",
        "meal": "seafood",
        "reason": "The textbook match: briny shellfish and flinty Chablis."
      },
      {
        "dish": "Goat Cheese Salad",
        "meal": "cheese",
        "reason": "Bright acidity meets tangy chèvre."
      }
    ]
  },
  {
    "keywords": [
      "chardonnay",
      "bourgogne blanc",
      "meursault"
    ],
    "dishes": [
      {
        "dish": "Roast Chicken with Lemon",
        "meal": "poultry",
        "reason": "Round fruit and gentle oak flatter a golden roast bird."
      },
      {
        "dish": "Lobster with Butter",
        "meal": "seafood",
        "reason": "Creamy texture meets sweet shellfish and butter."
      },
      {
        "dish": "Butternut Squash Risotto",
        "meal": "vegetarian",
        "reason": "Rich, creamy rice echoes the wine's texture."
      }
    ]
  },
  {
    "keywords": [
      "sauvignon blanc",
      "sancerre",
      "pouilly",
      "marlborough"
    ],
    "dishes": [
      {
        "dish": "Goat Cheese & Herb Tart",
        "meal": "cheese",
        "reason": "Zesty acidity and herbal notes love fresh chèvre."
      },
      {
        "dish": "Grilled Shrimp with Lime",
        "meal": "seafood",
        "reason": "Citrus in the glass, citrus on the plate."
      },
      {
        "dish": "Asparagus & Pea Salad",
        "meal": "vegetarian",
        "reason": "Green, grassy notes match spring vegetables."
      }
    ]
  },
  {
    "keywords": [
      "riesling",
      "mosel",
      "alsace"
    ],
    "dishes": [
      {
        "dish": "Thai Green Curry",
        "meal": "poultry",
        "reason": "A touch of sweetness cools chili heat."
      },
      {
        "dish": "Pork Schnitzel",
        "meal": "meat",
        "reason": "Racy acidity cuts crisp, fried pork."
      },
      {
        "dish": "Spicy Tofu Stir-Fry",
        "meal": "vegetarian",
        "reason": "Off-dry fruit balances ginger and spice."
      }
    ]
  },
  {
    "keywords": [
      "pinot grigio",
      "pinot gris"
    ],
    "dishes": [
      {
        "dish": "Lemon Garlic Shrimp",
        "meal": "seafood",
        "reason": "Light, crisp and clean with citrusy seafood."
      },
      {
        "dish": "Caprese Salad",
        "meal": "vegetarian",
        "reason": "Delicate fruit for fresh mozzarella and tomato."
      }
    ]
  },
  {
    "keywords": [
      "champagne",
      "prosecco",
      "cava",
      "crémant",
      "cremant",
      "brut",
      "sparkling"
    ],
    "dishes": [
      {
        "dish": "Fried Calamari",
        "meal": "seafood",
        "reason": "Fine bubbles scrub the palate between salty, crisp bites."
      },
      {
        "dish": "Oysters & Caviar",
        "meal": "seafood",
        "reason": "A celebration classic of brine and brioche."
      },
      {
        "dish": "Truffle Popcorn",
        "meal": "vegetarian",
        "reason": "Salty, earthy snacks are a bubbly favorite."
      },
      {
        "dish": "Triple-Cream Brie",
        "meal": "cheese",
        "reason": "Acidity and bubbles cut through rich, buttery cheese."
      }
    ]
  },
  {
    "keywords": [
      "rosé",
      "rose",
      "provence",
      "mateus"
    ],
    "dishes": [
      {
        "dish": "Niçoise Salad",
        "meal": "seafood",
        "reason": "Provençal rosé meets tuna, olives and eggs."
      },
      {
        "dish": "Grilled Chicken Skewers",
        "meal": "poultry",
        "reason": "Fresh red-berry notes suit lightly charred chicken."
      },
      {
        "dish": "Watermelon & Feta",
        "meal": "cheese",
        "reason": "Summer fruit and salty cheese."
      }
    ]
  },
  {
    "keywords": [
      "port",
      "sauternes",
      "tokaji",
      "ice wine",
      "moscato",
      "dessert"
    ],
    "dishes": [
      {
        "dish": "Dark Chocolate Torte",
        "meal": "dessert",
        "reason": "Sweet, rich wine matches deep cocoa."
      },
      {
        "dish": "Blue Cheese & Walnuts",
        "meal": "cheese",
        "reason": "Sweet and salty: a classic contrast."
      },
      {
        "dish": "Crème Brûlée",
        "meal": "dessert",
        "reason": "Caramel notes in the glass and on the plate."
      }
    ]
  }
];
const fallbacks = {
  "red": [
    {
      "dish": "Grilled Steak",
      "meal": "meat",
      "reason": "A dependable match for most dry reds."
    },
    {
      "dish": "Mushroom Pasta",
      "meal": "vegetarian",
      "reason": "Earthy flavors flatter red fruit."
    },
    {
      "dish": "Aged Gouda",
      "meal": "cheese",
      "reason": "Caramel-nutty cheese softens tannin."
    }
  ],
  "white": [
    {
      "dish": "Roast Chicken",
      "meal": "poultry",
      "reason": "A crowd-pleaser for most dry whites."
    },
    {
      "dish": "Grilled White Fish",
      "meal": "seafood",
      "reason": "Fresh acidity lifts delicate fish."
    },
    {
      "dish": "Herbed Goat Cheese",
      "meal": "cheese",
      "reason": "Tangy cheese loves crisp whites."
    }
  ],
  "rose": [
    {
      "dish": "Mediterranean Mezze",
      "meal": "vegetarian",
      "reason": "Hummus, olives and grilled vegetables."
    },
    {
      "dish": "Grilled Salmon",
      "meal": "seafood",
      "reason": "Berry notes and freshness suit richer fish."
    }
  ],
  "sparkling": [
    {
      "dish": "Fried Calamari",
      "meal": "seafood",
      "reason": "Bubbles and salt are a perfect contrast."
    },
    {
      "dish": "Brie & Crackers",
      "meal": "cheese",
      "reason": "Creamy cheese and crisp acidity."
    }
  ],
  "dessert": [
    {
      "dish": "Fruit Tart",
      "meal": "dessert",
      "reason": "The wine should be as sweet as the dessert."
    },
    {
      "dish": "Blue Cheese",
      "meal": "cheese",
      "reason": "Sweet and salty contrast."
    }
  ]
};
const guide = {
  "any": [
    {
      "wine": "Pinot Noir",
      "dish": "Roast duck or mushroom risotto",
      "reason": "Silky red fruit and bright acidity suit many savory dishes."
    },
    {
      "wine": "Chardonnay or Chablis",
      "dish": "Lemon roast chicken or lobster",
      "reason": "Versatile white wines for poultry and seafood."
    },
    {
      "wine": "Dry Rosé",
      "dish": "Grilled vegetables or Mediterranean mezze",
      "reason": "Fresh berry notes pair with light lunches and shared plates."
    }
  ],
  "meat": [
    {
      "wine": "Cabernet Sauvignon",
      "dish": "Grilled ribeye",
      "reason": "Firm tannin softens against a well-marbled steak."
    },
    {
      "wine": "Malbec or Syrah",
      "dish": "Steak with chimichurri or smoky ribs",
      "reason": "Dark fruit and spice stand up to grilled and smoky meats."
    },
    {
      "wine": "Sangiovese",
      "dish": "Pasta Bolognese",
      "reason": "Bright acidity balances tomato sauce and rich ragù."
    }
  ],
  "poultry": [
    {
      "wine": "Chardonnay or Chablis",
      "dish": "Roast chicken with lemon",
      "reason": "Fresh acidity and citrus suit a golden roast bird."
    },
    {
      "wine": "Pinot Noir",
      "dish": "Roast duck with cherries",
      "reason": "Light tannin and cherry notes complement rich poultry."
    },
    {
      "wine": "Riesling or Dry Rosé",
      "dish": "Herb-roasted turkey or grilled chicken",
      "reason": "Lively fruit pairs with herbs and gently spiced dishes."
    }
  ],
  "seafood": [
    {
      "wine": "Sauvignon Blanc",
      "dish": "Grilled shrimp with lime",
      "reason": "Zesty citrus lifts delicate shrimp and white fish."
    },
    {
      "wine": "Chablis or Champagne",
      "dish": "Oysters or fried calamari",
      "reason": "Crisp acidity balances briny and salty seafood."
    },
    {
      "wine": "Pinot Noir or Dry Rosé",
      "dish": "Seared salmon or tuna",
      "reason": "Light red fruit won't overpower richer fish."
    }
  ],
  "vegetarian": [
    {
      "wine": "Pinot Noir",
      "dish": "Mushroom risotto",
      "reason": "Earthy notes meet savory mushrooms."
    },
    {
      "wine": "Sauvignon Blanc",
      "dish": "Asparagus and pea salad",
      "reason": "Green, herbal notes match spring vegetables."
    },
    {
      "wine": "Sangiovese",
      "dish": "Margherita pizza",
      "reason": "Bright cherry fruit and acidity match tomato and basil."
    }
  ],
  "cheese": [
    {
      "wine": "Sauvignon Blanc",
      "dish": "Fresh goat cheese",
      "reason": "Zesty acidity meets tangy chèvre."
    },
    {
      "wine": "Champagne or other Sparkling Wine",
      "dish": "Triple-cream Brie",
      "reason": "Acidity and bubbles cut through rich, buttery cheese."
    },
    {
      "wine": "Pinot Noir",
      "dish": "Gruyère and Comté",
      "reason": "Nutty alpine cheeses love Pinot's soft fruit."
    }
  ],
  "dessert": [
    {
      "wine": "Sauternes",
      "dish": "Crème brûlée",
      "reason": "Honeyed sweetness complements caramel and custard."
    },
    {
      "wine": "Moscato",
      "dish": "Fruit tart",
      "reason": "Light, sweet fruit pairs with fresh berries and pastry."
    },
    {
      "wine": "Port",
      "dish": "Dark chocolate torte",
      "reason": "Sweet, rich wine matches deep cocoa."
    }
  ]
};

function text(value) {
  return typeof value === 'string' ? value : '';
}

export function suggestions(bottle, filter = 'any') {
  const haystack = [bottle.grape ?? bottle.blend, bottle.name, bottle.region, bottle.producer]
    .map(text).join(' ').toLowerCase();
  let found = [];
  for (const rule of rules) {
    if (rule.keywords.some(keyword => haystack.includes(keyword))) {
      for (const item of rule.dishes) {
        if (!found.some(existing => existing.dish === item.dish)) found.push({ ...item });
      }
    }
  }
  if (found.length === 0) {
    const style = text(bottle.style).toLowerCase().replace('rosé', 'rose');
    found = (fallbacks[style] || fallbacks.red).map(item => ({ ...item }));
  }
  const own = text(bottle.foodPairing).trim();
  if (own) {
    found.unshift({ dish: own, reason: "Your own pairing from this bottle's card.", meal: 'any', isYours: true });
  }
  return filter === 'any' ? found : found.filter(item => item.meal === filter || item.isYours);
}

export function content(filter, bottles) {
  const selected = Object.hasOwn(guide, filter) ? filter : 'any';
  const wines = Array.isArray(bottles) ? bottles : [];
  const cellarMatches = [];
  for (const bottle of wines) {
    const pairings = suggestions(bottle, selected);
    if (pairings.length) cellarMatches.push({ bottle, pairings });
  }
  let emptyStateMessage = null;
  if (!cellarMatches.length) {
    if (!wines.length) {
      emptyStateMessage = 'Your Private Wine Log Cellar is empty for now. The wine suggestions above are ready whenever you are, or add a bottle to see its own pairings.';
    } else if (selected === 'any') {
      emptyStateMessage = 'No pairings from your Private Wine Log Cellar yet. Enjoy the wine suggestions above, or add more details to your bottles.';
    } else {
      const label = categories.find(category => category.id === selected).label;
      emptyStateMessage = 'No bottles in your Private Wine Log Cellar match ' + label + ' yet. Enjoy the wine suggestions above, or add a bottle that pairs with this meal.';
    }
  }
  return { filter: selected, suggestions: guide[selected], cellarMatches, emptyStateMessage };
}

export function renderPairingGuide(react, Bottle, bottles, selected, setSelected, openBottle) {
  const h = react.jsx;
  const hs = react.jsxs;
  const page = content(selected, bottles);
  const label = categories.find(category => category.id === page.filter).label;

  const pairing = (item, index) => hs('div', {
    className: 'wlp-pairing',
    children: [
      hs('h4', { children: [
        item.dish,
        item.isYours ? h('span', { className: 'wlp-yours', children: 'YOURS' }) : null,
      ] }),
      h('p', { children: item.reason }),
    ],
  }, index);

  return hs('div', {
    className: 'card wlp',
    children: [
      hs('div', { className: 'section-title wlp-title', children: [
        h('h2', { children: 'Pairing Guide' }),
      ] }),
      h('p', { className: 'wlp-subtitle', children: 'Wine-style suggestions and pairings from your Private Wine Log Cellar.' }),
      hs('div', { className: 'pills', children: categories.map(category =>
        h('button', {
          type: 'button',
          className: 'pill ' + (page.filter === category.id ? 'active' : ''),
          'aria-pressed': page.filter === category.id,
          onClick: () => setSelected(category.id),
          children: category.label,
        }, category.id)) }),
      hs('section', { className: 'wlp-guide', children: [
        h('h3', { children: page.filter === 'any' ? 'Suggested wine styles' : label + ' wine suggestions' }),
        ...page.suggestions.map(item => hs('div', { className: 'wlp-suggestion', children: [
          h('h4', { children: item.wine }),
          h('strong', { children: item.dish }),
          h('p', { children: item.reason }),
        ] }, item.wine)),
      ] }),
      h('h3', { className: 'wlp-cellar', children: 'From your Private Wine Log Cellar' }),
      page.emptyStateMessage
        ? h('p', { className: 'wlp-empty', role: 'status', children: page.emptyStateMessage })
        : page.cellarMatches.map(({ bottle, pairings }) => hs('article', {
            className: 'pairing-item',
            children: [
              h('div', { className: 'mini-bottle' + (bottle.style === 'Red' ? ' red' : ''), children:
                h(Bottle, { style: bottle.style, photo: bottle.photo, alt: '' }) }),
              hs('div', { className: 'wlp-details', children: [
                h('div', { className: 'kicker', children: bottle.name }),
                h('div', { className: 'muted', children: [bottle.producer, bottle.region].filter(Boolean).join(' · ') }),
                ...pairings.slice(0, 2).map(pairing),
                pairings.length > 2 ? hs('details', { children: [
                  h('summary', { children: [
                    h('span', { className: 'wlp-more', children: 'Show ' + (pairings.length - 2) + ' more' }),
                    h('span', { className: 'wlp-less', children: 'Show fewer' }),
                  ] }),
                  ...pairings.slice(2).map(pairing),
                ] }, page.filter) : null,
                h('button', { className: 'text-btn', type: 'button', onClick: () => openBottle(bottle.id), children: 'Open bottle card ›' }),
              ] }),
            ],
          }, bottle.id)),
      h('p', { className: 'wlp-footer', children: 'Suggestions come from a built-in pairing guide matched on grape, style and region. They run on this device.' }),
      h('p', { className: 'wlp-footer', children: 'Please enjoy responsibly. Not medical advice.' }),
    ],
  });
}
