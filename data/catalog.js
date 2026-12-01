/* Naija Food Prices — sample/demo catalogue data for the Next.js site. */

export const categories = [
    { id: 'staples', label: 'Staples & Grains', desc: 'Rice, beans, maize and everyday grains.', icon: 'rice' },
    { id: 'produce', label: 'Fresh Produce', desc: 'Tomatoes, pepper, yam and fresh vegetables.', icon: 'tomato' },
    { id: 'cooking', label: 'Cooking Essentials', desc: 'Palm oil, salt, paste and kitchen staples.', icon: 'oil' },
    { id: 'packaged', label: 'Packaged Foods', desc: 'Noodles, bread, milk and quick meals.', icon: 'noodles' },
    { id: 'protein', label: 'Protein & Fish', desc: 'Fish, meat, chicken and eggs.', icon: 'fish' },
    { id: 'spices', label: 'Spices & Seasonings', desc: 'Pepper, curry, thyme and flavour cubes.', icon: 'spice' },
    { id: 'drinks', label: 'Drinks & Beverages', desc: 'Water, juice, soft drinks and local drinks.', icon: 'drink' }
  ];

export const products = [
    {
      id: 'basmati-rice', name: 'Basmati Rice – 5kg', category: 'staples', categoryLabel: 'Staples & Grains',
      visual: 'rice', shop: 'Lagos Food Market', location: 'Lagos', was: 10900,
      image: '/assets/products/basmati-rice.jpg',
      tags: ['rice', 'basmati', 'grains', 'food'],
      sellers: [
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Pickup today', price: 8500 },
        { shop: 'Kano Grains Hub', location: 'Kano', note: 'Market stall', price: 8900 },
        { shop: 'Alaba Global Foods', location: 'Lagos', note: 'Delivery available', price: 9200 }
      ]
    },
    {
      id: 'ofada-rice', name: 'Local Ofada Rice – 5kg', category: 'staples', categoryLabel: 'Staples & Grains',
      visual: 'rice', shop: 'Ibadan Grain Store', location: 'Ibadan', was: 8900,
      image: '/assets/products/ofada-rice.jpg',
      tags: ['rice', 'ofada', 'local rice', 'grains'],
      sellers: [
        { shop: 'Ibadan Grain Store', location: 'Ibadan', note: 'Pickup today', price: 7200 },
        { shop: 'Bodija Market', location: 'Ibadan', note: 'Market stall', price: 7600 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 8100 }
      ]
    },
    {
      id: 'brown-beans', name: 'Brown Beans – 5kg', category: 'staples', categoryLabel: 'Staples & Grains',
      visual: 'beans', shop: 'Kano Main Market', location: 'Kano', was: 11800,
      image: '/assets/products/brown-beans.jpg',
      tags: ['beans', 'brown beans', 'grains', 'protein'],
      sellers: [
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 9500 },
        { shop: 'Kaduna Grain Depot', location: 'Kaduna', note: 'Pickup today', price: 9900 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 10600 }
      ]
    },
    {
      id: 'maize', name: 'Yellow Maize – 10kg', category: 'staples', categoryLabel: 'Staples & Grains',
      visual: 'maize', shop: 'Kaduna Grain Depot', location: 'Kaduna', was: 7800,
      image: '/assets/products/maize.jpg',
      tags: ['maize', 'grain', 'corn', 'staples'],
      sellers: [
        { shop: 'Kaduna Grain Depot', location: 'Kaduna', note: 'Pickup today', price: 6200 },
        { shop: 'Kano Grains Hub', location: 'Kano', note: 'Market stall', price: 6700 },
        { shop: 'Ibadan Grain Store', location: 'Ibadan', note: 'Delivery available', price: 7300 }
      ]
    },
    {
      id: 'garri', name: 'Yellow Garri – 5kg', category: 'staples', categoryLabel: 'Staples & Grains',
      visual: 'rice', shop: 'Ibadan Grain Store', location: 'Ibadan', was: 7200,
      image: '/assets/products/garri.jpg',
      tags: ['garri', 'cassava', 'staples', 'food'],
      sellers: [
        { shop: 'Ibadan Grain Store', location: 'Ibadan', note: 'Market stall', price: 5500 },
        { shop: 'Abeokuta Food Market', location: 'Abeokuta', note: 'Pickup today', price: 5900 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 6400 }
      ]
    },
    {
      id: 'semolina', name: 'Semolina – 2kg', category: 'staples', categoryLabel: 'Staples & Grains',
      visual: 'rice', shop: 'Abuja Wholesale', location: 'Abuja (FCT)', was: 4200,
      image: '/assets/products/semolina.jpg',
      tags: ['semolina', 'wheat', 'staples', 'food'],
      sellers: [
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Pickup today', price: 3200 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 3600 },
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 3900 }
      ]
    },

    {
      id: 'tomatoes-basket', name: 'Fresh Tomatoes – 10kg Basket', category: 'produce', categoryLabel: 'Fresh Produce',
      visual: 'tomato', shop: 'Port Harcourt Food Market', location: 'Port Harcourt', was: 9500,
      image: '/assets/products/tomatoes-basket.jpg',
      tags: ['tomatoes', 'fresh food', 'vegetables', 'basket'],
      sellers: [
        { shop: 'Port Harcourt Food Market', location: 'Port Harcourt', note: 'Market stall', price: 7500 },
        { shop: 'Ibadan Food Market', location: 'Ibadan', note: 'Pickup today', price: 8200 },
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Delivery available', price: 8900 }
      ]
    },
    {
      id: 'yam-10kg', name: 'Yam Tuber – 10kg', category: 'produce', categoryLabel: 'Fresh Produce',
      visual: 'yam', shop: 'Ibadan Food Market', location: 'Ibadan', was: 10500,
      image: '/assets/products/yam-10kg.jpg',
      tags: ['yam', 'food', 'tuber', 'produce'],
      sellers: [
        { shop: 'Ibadan Food Market', location: 'Ibadan', note: 'Market stall', price: 8500 },
        { shop: 'Kano Main Market', location: 'Kano', note: 'Pickup today', price: 9200 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 9800 }
      ]
    },
    {
      id: 'fresh-pepper', name: 'Fresh Chilli Pepper – 2kg', category: 'produce', categoryLabel: 'Fresh Produce',
      visual: 'pepper', shop: 'Kano Main Market', location: 'Kano', was: 5600,
      image: '/assets/products/fresh-pepper.jpg',
      tags: ['pepper', 'chilli', 'fresh produce', 'vegetables'],
      sellers: [
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 4200 },
        { shop: 'Bodija Market', location: 'Ibadan', note: 'Pickup today', price: 4700 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 5200 }
      ]
    },
    {
      id: 'irish-potato', name: 'Irish Potatoes – 5kg', category: 'produce', categoryLabel: 'Fresh Produce',
      visual: 'yam', shop: 'Jos Central Market', location: 'Jos', was: 8500,
      image: '/assets/products/irish-potato.jpg',
      tags: ['potato', 'irish potato', 'vegetables', 'produce'],
      sellers: [
        { shop: 'Jos Central Market', location: 'Jos', note: 'Market stall', price: 6800 },
        { shop: 'Kaduna Food Depot', location: 'Kaduna', note: 'Pickup today', price: 7400 },
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Delivery available', price: 8100 }
      ]
    },
    {
      id: 'banana-bunch', name: 'Bananas – 1 Bunch', category: 'produce', categoryLabel: 'Fresh Produce',
      visual: 'banana', shop: 'Abeokuta Food Market', location: 'Abeokuta', was: 3400,
      image: '/assets/products/banana-bunch.jpg',
      tags: ['banana', 'fruit', 'fresh produce', 'food'],
      sellers: [
        { shop: 'Abeokuta Food Market', location: 'Abeokuta', note: 'Market stall', price: 2500 },
        { shop: 'Ibadan Food Market', location: 'Ibadan', note: 'Pickup today', price: 2900 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 3200 }
      ]
    },

    {
      id: 'palm-oil', name: 'Palm Oil – 5 Litres', category: 'cooking', categoryLabel: 'Cooking Essentials',
      visual: 'oil', shop: 'Kano Main Market', location: 'Kano', was: 12500,
      image: '/assets/products/palm-oil.jpg',
      tags: ['oil', 'palm oil', 'cooking', 'food'],
      sellers: [
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 9800 },
        { shop: 'Kaduna Food Depot', location: 'Kaduna', note: 'Pickup today', price: 10500 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 11200 }
      ]
    },
    {
      id: 'vegetable-oil', name: 'Vegetable Oil – 5 Litres', category: 'cooking', categoryLabel: 'Cooking Essentials',
      visual: 'oil', shop: 'Lagos Food Market', location: 'Lagos', was: 14000,
      image: '/assets/products/vegetable-oil.jpg',
      tags: ['vegetable oil', 'cooking oil', 'cooking', 'food'],
      sellers: [
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Pickup today', price: 11500 },
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Delivery available', price: 12200 },
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 13100 }
      ]
    },
    {
      id: 'salt', name: 'Refined Salt – 1kg', category: 'cooking', categoryLabel: 'Cooking Essentials',
      visual: 'spice', shop: 'Kaduna Food Depot', location: 'Kaduna', was: 1200,
      image: '/assets/products/salt.jpg',
      tags: ['salt', 'seasoning', 'cooking', 'food'],
      sellers: [
        { shop: 'Kaduna Food Depot', location: 'Kaduna', note: 'Pickup today', price: 900 },
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 1000 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 1100 }
      ]
    },
    {
      id: 'tomato-paste', name: 'Tomato Paste – Carton', category: 'cooking', categoryLabel: 'Cooking Essentials',
      visual: 'tomato', shop: 'Abuja Wholesale', location: 'Abuja (FCT)', was: 10500,
      image: '/assets/products/tomato-paste.jpg',
      tags: ['tomato paste', 'cooking', 'stew', 'food'],
      sellers: [
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Wholesale pickup', price: 8500 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 9200 },
        { shop: 'Ibadan Food Market', location: 'Ibadan', note: 'Market stall', price: 9800 }
      ]
    },
    {
      id: 'indomie-carton', name: 'Indomie Noodles – Carton', category: 'packaged', categoryLabel: 'Packaged Foods',
      visual: 'noodles', shop: 'Abuja Wholesale', location: 'Abuja (FCT)', was: 16800,
      image: '/assets/products/indomie-carton.jpg',
      tags: ['indomie', 'noodles', 'carton', 'food'],
      sellers: [
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Wholesale pickup', price: 14500 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 15200 },
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 15900 }
      ]
    },
    {
      id: 'bread-loaf', name: 'Fresh Bread – 500g Loaf', category: 'packaged', categoryLabel: 'Packaged Foods',
      visual: 'bread', shop: 'Lagos Neighbourhood Bakery', location: 'Lagos', was: 1600,
      image: '/assets/products/bread-loaf.jpg',
      tags: ['bread', 'bakery', 'breakfast', 'food'],
      sellers: [
        { shop: 'Lagos Neighbourhood Bakery', location: 'Lagos', note: 'Pickup today', price: 1200 },
        { shop: 'Ibadan Bake House', location: 'Ibadan', note: 'Market stall', price: 1350 },
        { shop: 'Abuja Daily Bread', location: 'Abuja (FCT)', note: 'Delivery available', price: 1500 }
      ]
    },
    {
      id: 'evaporated-milk', name: 'Evaporated Milk – Carton', category: 'packaged', categoryLabel: 'Packaged Foods',
      visual: 'milk', shop: 'Kano Food Market', location: 'Kano', was: 10500,
      image: '/assets/products/evaporated-milk.jpg',
      tags: ['milk', 'evaporated milk', 'carton', 'food'],
      sellers: [
        { shop: 'Kano Food Market', location: 'Kano', note: 'Pickup today', price: 8500 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 9200 },
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Market stall', price: 9900 }
      ]
    },
    {
      id: 'biscuits', name: 'Biscuits – Family Carton', category: 'packaged', categoryLabel: 'Packaged Foods',
      visual: 'bread', shop: 'Bodija Market', location: 'Ibadan', was: 8200,
      image: '/assets/products/biscuits.jpg',
      tags: ['biscuits', 'snacks', 'carton', 'food'],
      sellers: [
        { shop: 'Bodija Market', location: 'Ibadan', note: 'Market stall', price: 6500 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 7100 },
        { shop: 'Kano Main Market', location: 'Kano', note: 'Pickup today', price: 7700 }
      ]
    },

    {
      id: 'frozen-chicken', name: 'Frozen Chicken – 5kg', category: 'protein', categoryLabel: 'Protein & Fish',
      visual: 'meat', shop: 'Lagos Cold Store', location: 'Lagos', was: 19500,
      image: '/assets/products/frozen-chicken.jpg',
      tags: ['chicken', 'frozen chicken', 'meat', 'protein'],
      sellers: [
        { shop: 'Lagos Cold Store', location: 'Lagos', note: 'Pickup today', price: 16500 },
        { shop: 'Abuja Food Market', location: 'Abuja (FCT)', note: 'Delivery available', price: 17500 },
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 18700 }
      ]
    },
    {
      id: 'smoked-catfish', name: 'Smoked Catfish – 1kg', category: 'protein', categoryLabel: 'Protein & Fish',
      visual: 'fish', shop: 'Port Harcourt Food Market', location: 'Port Harcourt', was: 9500,
      image: '/assets/products/smoked-catfish.jpg',
      tags: ['fish', 'catfish', 'smoked fish', 'protein'],
      sellers: [
        { shop: 'Port Harcourt Food Market', location: 'Port Harcourt', note: 'Market stall', price: 7500 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 8200 },
        { shop: 'Ibadan Food Market', location: 'Ibadan', note: 'Pickup today', price: 8900 }
      ]
    },
    {
      id: 'beef', name: 'Fresh Beef – 5kg', category: 'protein', categoryLabel: 'Protein & Fish',
      visual: 'meat', shop: 'Kano Central Abattoir', location: 'Kano', was: 26500,
      image: '/assets/products/beef.jpg',
      tags: ['beef', 'meat', 'protein', 'food'],
      sellers: [
        { shop: 'Kano Central Abattoir', location: 'Kano', note: 'Pickup today', price: 22500 },
        { shop: 'Kaduna Meat Market', location: 'Kaduna', note: 'Market stall', price: 23800 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 25100 }
      ]
    },
    {
      id: 'eggs', name: 'Chicken Eggs – Tray of 30', category: 'protein', categoryLabel: 'Protein & Fish',
      visual: 'egg', shop: 'Ibadan Food Market', location: 'Ibadan', was: 5400,
      image: '/assets/products/eggs.jpg',
      tags: ['eggs', 'chicken eggs', 'protein', 'food'],
      sellers: [
        { shop: 'Ibadan Food Market', location: 'Ibadan', note: 'Market stall', price: 4200 },
        { shop: 'Abeokuta Food Market', location: 'Abeokuta', note: 'Pickup today', price: 4600 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 5000 }
      ]
    },

    {
      id: 'dried-pepper', name: 'Dried Red Pepper – 1kg', category: 'spices', categoryLabel: 'Spices & Seasonings',
      visual: 'pepper', shop: 'Kano Main Market', location: 'Kano', was: 8500,
      image: '/assets/products/dried-pepper.jpg',
      tags: ['pepper', 'dried pepper', 'spices', 'seasoning'],
      sellers: [
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 6800 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 7400 },
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Pickup today', price: 8100 }
      ]
    },
    {
      id: 'curry-powder', name: 'Curry Powder – 500g', category: 'spices', categoryLabel: 'Spices & Seasonings',
      visual: 'spice', shop: 'Lagos Food Market', location: 'Lagos', was: 4200,
      image: '/assets/products/curry-powder.jpg',
      tags: ['curry', 'spice', 'seasoning', 'food'],
      sellers: [
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Pickup today', price: 3200 },
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 3600 },
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Delivery available', price: 3900 }
      ]
    },
    {
      id: 'thyme', name: 'Dried Thyme – 500g', category: 'spices', categoryLabel: 'Spices & Seasonings',
      visual: 'spice', shop: 'Abuja Wholesale', location: 'Abuja (FCT)', was: 3800,
      image: '/assets/products/thyme.jpg',
      tags: ['thyme', 'spice', 'seasoning', 'food'],
      sellers: [
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Pickup today', price: 2800 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 3200 },
        { shop: 'Bodija Market', location: 'Ibadan', note: 'Market stall', price: 3500 }
      ]
    },
    {
      id: 'maggi-cubes', name: 'Seasoning Cubes – Carton', category: 'spices', categoryLabel: 'Spices & Seasonings',
      visual: 'spice', shop: 'Bodija Market', location: 'Ibadan', was: 11500,
      image: '/assets/products/maggi-cubes.jpg',
      tags: ['seasoning', 'maggi', 'cubes', 'food'],
      sellers: [
        { shop: 'Bodija Market', location: 'Ibadan', note: 'Market stall', price: 9500 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 10200 },
        { shop: 'Kano Main Market', location: 'Kano', note: 'Pickup today', price: 10900 }
      ]
    },

    {
      id: 'bottled-water', name: 'Bottled Water – 75cl x 12', category: 'drinks', categoryLabel: 'Drinks & Beverages',
      visual: 'drink', shop: 'Kano Main Market', location: 'Kano', was: 4800,
      image: '/assets/products/bottled-water.png',
      tags: ['water', 'bottled water', 'drinks', 'beverages'],
      sellers: [
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 3800 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 4200 },
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Pickup today', price: 4500 }
      ]
    },
    {
      id: 'orange-juice', name: 'Orange Juice – 1 Litre', category: 'drinks', categoryLabel: 'Drinks & Beverages',
      visual: 'drink', shop: 'Lagos Food Market', location: 'Lagos', was: 4500,
      image: '/assets/products/orange-juice.jpg',
      tags: ['juice', 'orange juice', 'drinks', 'beverages'],
      sellers: [
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Pickup today', price: 3500 },
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Delivery available', price: 3900 },
        { shop: 'Kano Main Market', location: 'Kano', note: 'Market stall', price: 4200 }
      ]
    },
    {
      id: 'soft-drinks', name: 'Soft Drinks – Carton', category: 'drinks', categoryLabel: 'Drinks & Beverages',
      visual: 'drink', shop: 'Abuja Wholesale', location: 'Abuja (FCT)', was: 13000,
      image: '/assets/products/soft-drinks.jpg',
      tags: ['soft drinks', 'soda', 'carton', 'beverages'],
      sellers: [
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Wholesale pickup', price: 10500 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Delivery available', price: 11300 },
        { shop: 'Ibadan Food Market', location: 'Ibadan', note: 'Market stall', price: 12200 }
      ]
    },
    {
      id: 'zobo-drink', name: 'Zobo Drink – 1 Litre', category: 'drinks', categoryLabel: 'Drinks & Beverages',
      visual: 'drink', shop: 'Ibadan Food Market', location: 'Ibadan', was: 1700,
      image: '/assets/products/zobo-drink.jpg',
      tags: ['zobo', 'local drink', 'beverages', 'food'],
      sellers: [
        { shop: 'Ibadan Food Market', location: 'Ibadan', note: 'Market stall', price: 1200 },
        { shop: 'Lagos Food Market', location: 'Lagos', note: 'Pickup today', price: 1400 },
        { shop: 'Abuja Wholesale', location: 'Abuja (FCT)', note: 'Delivery available', price: 1600 }
      ]
    }
  ];

export const suggestions = ['Rice', 'Beans', 'Garri', 'Yam', 'Tomatoes', 'Palm Oil'];

export const foodCollections = [
  {
    id: 'rice', label: 'Rice', desc: 'Compare local and premium rice across markets.',
    icon: 'rice', image: '/assets/products/basmati-rice.jpg', category: 'staples', tags: ['rice']
  },
  {
    id: 'beans', label: 'Beans', desc: 'Find affordable beans for everyday meals.',
    icon: 'beans', image: '/assets/products/brown-beans.jpg', category: 'staples', tags: ['beans', 'brown beans']
  },
  {
    id: 'garri', label: 'Garri', desc: 'Check garri prices before you buy.',
    icon: 'rice', image: '/assets/products/garri.jpg', category: 'staples', tags: ['garri', 'cassava']
  },
  {
    id: 'yam', label: 'Yam', desc: 'Explore yam tuber prices by city and market.',
    icon: 'yam', image: '/assets/products/yam-10kg.jpg', category: 'produce', tags: ['yam', 'tuber']
  },
  {
    id: 'tomatoes', label: 'Tomatoes', desc: 'Fresh tomato basket prices from sample sellers.',
    icon: 'tomato', image: '/assets/products/tomatoes-basket.jpg', category: 'produce', tags: ['tomatoes', 'tomato']
  },
  {
    id: 'onions', label: 'Onions', desc: 'Onion listings will appear as catalogue data is added.',
    icon: 'pepper', image: '/assets/categories/onions.jpg', category: 'produce', tags: ['onion', 'onions']
  },
  {
    id: 'palm-oil', label: 'Palm Oil', desc: 'Compare palm oil prices for your kitchen.',
    icon: 'oil', image: '/assets/products/palm-oil.jpg', category: 'cooking', tags: ['palm oil']
  },
  {
    id: 'groundnut-oil', label: 'Groundnut Oil', desc: 'Groundnut oil listings will appear as catalogue data is added.',
    icon: 'oil', image: '/assets/categories/groundnut-oil.jpg', category: 'cooking', tags: ['groundnut oil', 'groundnut']
  },
  {
    id: 'chicken', label: 'Chicken', desc: 'Frozen chicken prices from sample markets.',
    icon: 'meat', image: '/assets/products/frozen-chicken.jpg', category: 'protein', tags: ['chicken', 'frozen chicken']
  },
  {
    id: 'fish', label: 'Fish', desc: 'Smoked and fresh fish options in the catalogue.',
    icon: 'fish', image: '/assets/products/smoked-catfish.jpg', category: 'protein', tags: ['fish', 'catfish', 'smoked fish']
  },
  {
    id: 'vegetables', label: 'Vegetables', desc: 'Fresh vegetables and produce across Nigerian cities.',
    icon: 'sprout', image: '/assets/products/fresh-pepper.jpg', category: 'produce', tags: ['vegetables', 'pepper', 'potato', 'tomatoes']
  },
  {
    id: 'fruits', label: 'Fruits', desc: 'Fruit prices from available sample listings.',
    icon: 'banana', image: '/assets/products/banana-bunch.jpg', category: 'produce', tags: ['fruit', 'banana']
  }
];

export const quickLocations = ['Kano', 'Lagos', 'Abuja (FCT)', 'Kaduna'];

export const locationOptions = [
  { group: 'Major cities', items: ['Lagos', 'Kano', 'Abuja (FCT)', 'Kaduna', 'Ibadan', 'Port Harcourt'] },
  { group: 'Other locations', items: ['Enugu', 'Abeokuta', 'Ilorin', 'Jos', 'Maiduguri', 'Owerri', 'Calabar', 'Warri'] }
];

export const stateCityOptions = [
  { state: 'Lagos', cities: ['Lagos'] },
  { state: 'Kano', cities: ['Kano'] },
  { state: 'FCT', cities: ['Abuja (FCT)'] },
  { state: 'Kaduna', cities: ['Kaduna'] },
  { state: 'Oyo', cities: ['Ibadan'] },
  { state: 'Rivers', cities: ['Port Harcourt'] },
  { state: 'Enugu', cities: ['Enugu'] },
  { state: 'Ogun', cities: ['Abeokuta'] },
  { state: 'Kwara', cities: ['Ilorin'] },
  { state: 'Plateau', cities: ['Jos'] },
  { state: 'Borno', cities: ['Maiduguri'] },
  { state: 'Imo', cities: ['Owerri'] },
  { state: 'Cross River', cities: ['Calabar'] },
  { state: 'Delta', cities: ['Warri'] }
];

export const locationToState = Object.fromEntries(
  stateCityOptions.flatMap((group) => group.cities.map((city) => [city, group.state]))
);

export const steps = [
  { number: '01', icon: 'search', title: 'Search for your favourite food.', text: 'Type the food item you need and see relevant sample listings instantly.' },
  { number: '02', icon: 'chart', title: 'Compare prices from different markets.', text: 'Review sample prices, seller names and locations side by side.' },
  { number: '03', icon: 'check-circle', title: 'Choose the best option and save money.', text: 'Pick the option that works for your basket and keep more of your money.' }
];

export const features = [
  { icon: 'tag', title: 'Save money', text: 'Spot the lowest sample price before spending your hard-earned cash on groceries.' },
  { icon: 'chart', title: 'Compare prices easily', text: 'See multiple sample food offers for one item in a clean, simple view.' },
  { icon: 'map-pin', title: 'Discover affordable markets', text: 'Find sample food sellers across Lagos, Kano, Abuja, Kaduna and more cities.' },
  { icon: 'check-circle', title: 'Make better shopping decisions', text: 'Use clear price information to choose what works best for your budget.' },
  { icon: 'clock', title: 'Access updated food prices', text: 'The admin catalogue can be updated as genuine market information becomes available.' }
];

export const testimonials = [
  { initials: 'AB', name: 'Amina Bello', location: 'Kano, Nigeria', quote: 'Comparing rice prices before heading to the market helped me plan my food budget properly. I like that I can see different stalls in one place.' },
  { initials: 'CO', name: 'Chidi Okafor', location: 'Lagos, Nigeria', quote: 'I used to buy groceries from the first stall I found. Seeing sample food prices side by side makes the whole process feel clearer and less rushed.' },
  { initials: 'FM', name: 'Fatima Musa', location: 'Abuja (FCT), Nigeria', quote: 'The location filter is a nice idea. I want to know what food costs around Abuja before I leave the house, especially for fresh produce.' }
];

export const infoContent = {
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      'This is a concept site. We do not ask for personal details. Saved products are stored only in your own browser.',
      'Food listings, seller names and prices shown here are sample content for demonstration purposes only.',
      'Illustrative product photos are sourced from Wikimedia Commons and do not represent real sellers or live offers.',
      'A full privacy policy would be published before any real service launch.'
    ]
  },
  terms: {
    title: 'Terms and Conditions',
    paragraphs: [
      'Naija Food Prices is presented here as a demonstration concept. All food catalogue information is illustrative sample data and should not be treated as a live offer to sell.',
      'No purchases, payments or orders are processed through this page. Prices and seller details may not reflect real shops or current market prices.'
    ]
  }
};
