// Categories from the Lagos hairstyle catalogue
export const SERVICE_CATEGORIES = [
  { id: 'braids', name: 'Braids & Twists', icon: 'Sparkles' },
  { id: 'wigs', name: 'Wigs', icon: 'Crown' },
  { id: 'weaves', name: 'Weaves', icon: 'Layers' },
  { id: 'natural-hair', name: 'Natural Hair', icon: 'Leaf' },
  { id: 'cornrows', name: 'Cornrows', icon: 'Grid3x3' },
  { id: 'bridal-hair', name: 'Bridal & Occasion Hair', icon: 'Gem' },
  { id: 'locs', name: 'Locs', icon: 'Infinity' },
  { id: 'mens-hairstyles', name: "Men's Hairstyles", icon: 'Scissors' },
]

export const SERVICE_TYPES = [
  { id: 'home-service', name: 'Home Service', icon: 'Home' },
  { id: 'salon-visit', name: 'Salon Visit', icon: 'Store' },
]

export const PRICE_RANGES = [
  { id: 'budget', label: 'Budget', min: 0, max: 15000 },
  { id: 'mid-range', label: 'Mid-Range', min: 15000, max: 45000 },
  { id: 'premium', label: 'Premium', min: 45000, max: 150000 },
  { id: 'luxury', label: 'Luxury', min: 150000, max: null },
]

export const RATING_OPTIONS = [
  { value: 5, label: '5 Stars Only' },
  { value: 4, label: '4+ Stars' },
  { value: 3, label: '3+ Stars' },
  { value: 2, label: '2+ Stars' },
  { value: 1, label: 'Any Rating' },
]

export const EXPERIENCE_LEVELS = [
  { value: 1, label: '1+ years' },
  { value: 3, label: '3+ years' },
  { value: 5, label: '5+ years' },
  { value: 10, label: '10+ years' },
]

export const DISTANCE_OPTIONS = [
  { value: 5, label: 'Within 5 km' },
  { value: 10, label: 'Within 10 km' },
  { value: 25, label: 'Within 25 km' },
  { value: 50, label: 'Within 50 km' },
  { value: null, label: 'Any distance' },
]

export const AVAILABILITY_OPTIONS = [
  { id: 'today', label: 'Available Today' },
  { id: 'tomorrow', label: 'Available Tomorrow' },
  { id: 'this-week', label: 'This Week' },
  { id: 'weekend', label: 'Weekend' },
]
