export interface DetectedLocationOption {
  label: string;
  city?: string;
  region?: string;
  country: string;
}

/**
 * Curated global countries & major cities fallback so location detection
 * remains fast and accurate even when external geocoding is offline or rate-limited.
 */
export const FALLBACK_DETECTED_LOCATIONS: DetectedLocationOption[] = [
  { label: 'Manila, Philippines', city: 'Manila', country: 'Philippines' },
  { label: 'Quezon City, Philippines', city: 'Quezon City', country: 'Philippines' },
  { label: 'Makati, Philippines', city: 'Makati', country: 'Philippines' },
  { label: 'Cebu City, Philippines', city: 'Cebu City', country: 'Philippines' },
  { label: 'Davao City, Philippines', city: 'Davao City', country: 'Philippines' },
  { label: 'Baguio, Philippines', city: 'Baguio', country: 'Philippines' },
  { label: 'Tokyo, Japan', city: 'Tokyo', country: 'Japan' },
  { label: 'Osaka, Japan', city: 'Osaka', country: 'Japan' },
  { label: 'Kyoto, Japan', city: 'Kyoto', country: 'Japan' },
  { label: 'Seoul, South Korea', city: 'Seoul', country: 'South Korea' },
  { label: 'Busan, South Korea', city: 'Busan', country: 'South Korea' },
  { label: 'Singapore, Singapore', city: 'Singapore', country: 'Singapore' },
  { label: 'Bangkok, Thailand', city: 'Bangkok', country: 'Thailand' },
  { label: 'Kuala Lumpur, Malaysia', city: 'Kuala Lumpur', country: 'Malaysia' },
  { label: 'Jakarta, Indonesia', city: 'Jakarta', country: 'Indonesia' },
  { label: 'Ho Chi Minh City, Vietnam', city: 'Ho Chi Minh City', country: 'Vietnam' },
  { label: 'Hanoi, Vietnam', city: 'Hanoi', country: 'Vietnam' },
  { label: 'Taipei, Taiwan', city: 'Taipei', country: 'Taiwan' },
  { label: 'Hong Kong, China', city: 'Hong Kong', country: 'China' },
  { label: 'Shanghai, China', city: 'Shanghai', country: 'China' },
  { label: 'Beijing, China', city: 'Beijing', country: 'China' },
  { label: 'Bengaluru, India', city: 'Bengaluru', country: 'India' },
  { label: 'Mumbai, India', city: 'Mumbai', country: 'India' },
  { label: 'New Delhi, India', city: 'New Delhi', country: 'India' },
  { label: 'Dubai, United Arab Emirates', city: 'Dubai', country: 'United Arab Emirates' },
  { label: 'Sydney, Australia', city: 'Sydney', country: 'Australia' },
  { label: 'Melbourne, Australia', city: 'Melbourne', country: 'Australia' },
  { label: 'Auckland, New Zealand', city: 'Auckland', country: 'New Zealand' },
  { label: 'London, United Kingdom', city: 'London', country: 'United Kingdom' },
  { label: 'Manchester, United Kingdom', city: 'Manchester', country: 'United Kingdom' },
  { label: 'Edinburgh, United Kingdom', city: 'Edinburgh', country: 'United Kingdom' },
  { label: 'Dublin, Ireland', city: 'Dublin', country: 'Ireland' },
  { label: 'Paris, France', city: 'Paris', country: 'France' },
  { label: 'Berlin, Germany', city: 'Berlin', country: 'Germany' },
  { label: 'Munich, Germany', city: 'Munich', country: 'Germany' },
  { label: 'Amsterdam, Netherlands', city: 'Amsterdam', country: 'Netherlands' },
  { label: 'Zurich, Switzerland', city: 'Zurich', country: 'Switzerland' },
  { label: 'Stockholm, Sweden', city: 'Stockholm', country: 'Sweden' },
  { label: 'Oslo, Norway', city: 'Oslo', country: 'Norway' },
  { label: 'Copenhagen, Denmark', city: 'Copenhagen', country: 'Denmark' },
  { label: 'Helsinki, Finland', city: 'Helsinki', country: 'Finland' },
  { label: 'Madrid, Spain', city: 'Madrid', country: 'Spain' },
  { label: 'Barcelona, Spain', city: 'Barcelona', country: 'Spain' },
  { label: 'Lisbon, Portugal', city: 'Lisbon', country: 'Portugal' },
  { label: 'Milan, Italy', city: 'Milan', country: 'Italy' },
  { label: 'Rome, Italy', city: 'Rome', country: 'Italy' },
  { label: 'Warsaw, Poland', city: 'Warsaw', country: 'Poland' },
  { label: 'Prague, Czechia', city: 'Prague', country: 'Czechia' },
  { label: 'Vienna, Austria', city: 'Vienna', country: 'Austria' },
  { label: 'New York, United States', city: 'New York', country: 'United States' },
  { label: 'San Francisco, United States', city: 'San Francisco', country: 'United States' },
  { label: 'Los Angeles, United States', city: 'Los Angeles', country: 'United States' },
  { label: 'Seattle, United States', city: 'Seattle', country: 'United States' },
  { label: 'Austin, United States', city: 'Austin', country: 'United States' },
  { label: 'Chicago, United States', city: 'Chicago', country: 'United States' },
  { label: 'Boston, United States', city: 'Boston', country: 'United States' },
  { label: 'Miami, United States', city: 'Miami', country: 'United States' },
  { label: 'Toronto, Canada', city: 'Toronto', country: 'Canada' },
  { label: 'Vancouver, Canada', city: 'Vancouver', country: 'Canada' },
  { label: 'Montreal, Canada', city: 'Montreal', country: 'Canada' },
  { label: 'Mexico City, Mexico', city: 'Mexico City', country: 'Mexico' },
  { label: 'São Paulo, Brazil', city: 'São Paulo', country: 'Brazil' },
  { label: 'Buenos Aires, Argentina', city: 'Buenos Aires', country: 'Argentina' },
  { label: 'Bogotá, Colombia', city: 'Bogotá', country: 'Colombia' },
  { label: 'Cape Town, South Africa', city: 'Cape Town', country: 'South Africa' },
  { label: 'Nairobi, Kenya', city: 'Nairobi', country: 'Kenya' },
  { label: 'Lagos, Nigeria', city: 'Lagos', country: 'Nigeria' },
  { label: 'Cairo, Egypt', city: 'Cairo', country: 'Egypt' },
  // Countries
  { label: 'Philippines', country: 'Philippines' },
  { label: 'United States', country: 'United States' },
  { label: 'United Kingdom', country: 'United Kingdom' },
  { label: 'Canada', country: 'Canada' },
  { label: 'Japan', country: 'Japan' },
  { label: 'South Korea', country: 'South Korea' },
  { label: 'Singapore', country: 'Singapore' },
  { label: 'Australia', country: 'Australia' },
  { label: 'Germany', country: 'Germany' },
  { label: 'France', country: 'France' },
  { label: 'Netherlands', country: 'Netherlands' },
  { label: 'Spain', country: 'Spain' },
  { label: 'Italy', country: 'Italy' },
  { label: 'Brazil', country: 'Brazil' },
  { label: 'India', country: 'India' },
  { label: 'Indonesia', country: 'Indonesia' },
  { label: 'Malaysia', country: 'Malaysia' },
  { label: 'Thailand', country: 'Thailand' },
  { label: 'Vietnam', country: 'Vietnam' },
  { label: 'United Arab Emirates', country: 'United Arab Emirates' },
  { label: 'New Zealand', country: 'New Zealand' },
  { label: 'Switzerland', country: 'Switzerland' },
  { label: 'Sweden', country: 'Sweden' },
  { label: 'Norway', country: 'Norway' },
  { label: 'Denmark', country: 'Denmark' },
  { label: 'Ireland', country: 'Ireland' },
  { label: 'Portugal', country: 'Portugal' },
  { label: 'Poland', country: 'Poland' },
  { label: 'Mexico', country: 'Mexico' },
  { label: 'South Africa', country: 'South Africa' },
];

export function searchFallbackLocations(query: string): DetectedLocationOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return FALLBACK_DETECTED_LOCATIONS.slice(0, 12);
  return FALLBACK_DETECTED_LOCATIONS.filter(
    (loc) =>
      loc.label.toLowerCase().includes(q) ||
      (loc.city && loc.city.toLowerCase().includes(q)) ||
      loc.country.toLowerCase().includes(q)
  ).slice(0, 12);
}
