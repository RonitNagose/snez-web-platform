export type FoodCategory = 'Snacks' | 'Meals' | 'Beverages' | 'Fast Food' | 'Desserts';

export type CampusCanteen = {
  id: string;
  name: string;
  image: string;
  isOpen: boolean;
  preparationTime: string;
};

export type FoodItem = {
  id: string;
  name: string;
  canteenId: string;
  category: FoodCategory;
  price: number;
  image: string;
};

export const foodCategories: FoodCategory[] = [
  'Snacks',
  'Meals',
  'Beverages',
  'Fast Food',
  'Desserts',
];

export const campusCanteens: CampusCanteen[] = [
  {
    id: 'central-cafe',
    name: 'Central Cafe',
    image: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80',
    isOpen: true,
    preparationTime: '15–20 min',
  },
  {
    id: 'green-bowl',
    name: 'Green Bowl',
    image: 'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=800&q=80',
    isOpen: true,
    preparationTime: '10–15 min',
  },
  {
    id: 'campus-bites',
    name: 'Campus Bites',
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80',
    isOpen: false,
    preparationTime: 'Opens at 4 PM',
  },
  {
    id: 'the-noodle-hut',
    name: 'The Noodle Hut',
    image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80',
    isOpen: true,
    preparationTime: '20–25 min',
  },
  {
    id: 'sweet-stop',
    name: 'Sweet Stop',
    image: 'https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=800&q=80',
    isOpen: true,
    preparationTime: '10–15 min',
  },
];

export const campusFood: FoodItem[] = [
  {
    id: 'avocado-toast',
    name: 'Avocado Toast',
    canteenId: 'central-cafe',
    category: 'Snacks',
    price: 80,
    image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'berry-smoothie',
    name: 'Berry Smoothie',
    canteenId: 'central-cafe',
    category: 'Beverages',
    price: 50,
    image: 'https://images.unsplash.com/photo-1505252585461-04db1eb84625?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'grilled-cheese',
    name: 'Grilled Cheese',
    canteenId: 'central-cafe',
    category: 'Fast Food',
    price: 70,
    image: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'pancake-stack',
    name: 'Pancake Stack',
    canteenId: 'central-cafe',
    category: 'Desserts',
    price: 90,
    image: 'https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'rainbow-grain-bowl',
    name: 'Rainbow Grain Bowl',
    canteenId: 'green-bowl',
    category: 'Meals',
    price: 120,
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'veggie-wrap',
    name: 'Garden Veggie Wrap',
    canteenId: 'green-bowl',
    category: 'Meals',
    price: 90,
    image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'mango-lassi',
    name: 'Mango Lassi',
    canteenId: 'green-bowl',
    category: 'Beverages',
    price: 40,
    image: 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'hummus-plate',
    name: 'Hummus Snack Plate',
    canteenId: 'green-bowl',
    category: 'Snacks',
    price: 70,
    image: 'https://images.unsplash.com/photo-1577805947697-89e18249d767?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'classic-burger',
    name: 'Classic Smash Burger',
    canteenId: 'campus-bites',
    category: 'Fast Food',
    price: 130,
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'crispy-fries',
    name: 'Crispy Fries',
    canteenId: 'campus-bites',
    category: 'Snacks',
    price: 50,
    image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'chicken-tenders',
    name: 'Chicken Tenders',
    canteenId: 'campus-bites',
    category: 'Fast Food',
    price: 110,
    image: 'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'chocolate-milkshake',
    name: 'Chocolate Milkshake',
    canteenId: 'campus-bites',
    category: 'Beverages',
    price: 60,
    image: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'spicy-ramen',
    name: 'Spicy Miso Ramen',
    canteenId: 'the-noodle-hut',
    category: 'Meals',
    price: 140,
    image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'veggie-dumplings',
    name: 'Veggie Dumplings',
    canteenId: 'the-noodle-hut',
    category: 'Snacks',
    price: 80,
    image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'sesame-noodles',
    name: 'Sesame Noodles',
    canteenId: 'the-noodle-hut',
    category: 'Meals',
    price: 110,
    image: 'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'iced-matcha',
    name: 'Iced Matcha Latte',
    canteenId: 'the-noodle-hut',
    category: 'Beverages',
    price: 80,
    image: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'strawberry-cheesecake',
    name: 'Strawberry Cheesecake',
    canteenId: 'sweet-stop',
    category: 'Desserts',
    price: 70,
    image: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'chocolate-brownie',
    name: 'Fudge Brownie',
    canteenId: 'sweet-stop',
    category: 'Desserts',
    price: 50,
    image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'fruit-yogurt-cup',
    name: 'Fruit & Yogurt Cup',
    canteenId: 'sweet-stop',
    category: 'Snacks',
    price: 60,
    image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'vanilla-cold-brew',
    name: 'Vanilla Cold Brew',
    canteenId: 'sweet-stop',
    category: 'Beverages',
    price: 70,
    image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80',
  },
];
