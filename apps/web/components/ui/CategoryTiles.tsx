"use client";

export type CategoryTileItem = {
  icon: string;
  label: string;
  keyword: string;
  subtitle: string;
  route?: string;
};

export const PRIORITY_CATEGORIES: CategoryTileItem[] = [
  { icon: "🍽️", label: "Food", keyword: "Food", subtitle: "Food & dining", route: "/food" },
  { icon: "🍛", label: "Restaurants", keyword: "Restaurants", subtitle: "Dine-in & thali", route: "/food?category=Restaurants" },
  { icon: "☕", label: "Cafés", keyword: "Cafes", subtitle: "Coffee & hangouts", route: "/food?category=Cafes" },
  { icon: "🛒", label: "Grocery", keyword: "Grocery", subtitle: "Kirana & daily needs" },
  { icon: "🏥", label: "Hospitals", keyword: "Hospital", subtitle: "Clinics & medical care" },
  { icon: "💪", label: "Fitness", keyword: "Fitness", subtitle: "Gyms & yoga centres" },
  { icon: "⛽", label: "Petrol Pumps", keyword: "Petrol", subtitle: "Fuel & EV stations" },
  { icon: "🏛️", label: "Public Services", keyword: "Public Services", subtitle: "Civic & municipal offices" },
  { icon: "🚆", label: "Transport", keyword: "Transport", subtitle: "Bus, auto & rail" },
  { icon: "🛍️", label: "Shopping", keyword: "Shopping", subtitle: "Apparel & retail stores" },
  { icon: "🔧", label: "Home Services", keyword: "Home Services", subtitle: "Electricians & repair" },
];

interface CategoryTilesProps {
  items?: CategoryTileItem[];
  selectedKeyword?: string;
  onSelect: (item: CategoryTileItem) => void;
}

export default function CategoryTiles({
  items = PRIORITY_CATEGORIES,
  selectedKeyword = "",
  onSelect,
}: CategoryTilesProps) {
  return (
    <div className="sd-category-tiles" role="list" aria-label="Local categories">
      {items.map((item) => {
        const isActive =
          Boolean(selectedKeyword) &&
          (selectedKeyword.toLowerCase() === item.label.toLowerCase() ||
            selectedKeyword.toLowerCase() === item.keyword.toLowerCase());

        return (
          <button
            key={item.label}
            type="button"
            className={`sd-category-tile ${isActive ? "is-active" : ""}`}
            onClick={() => onSelect(item)}
            aria-pressed={isActive}
          >
            <span className="sd-category-tile-icon" aria-hidden="true">
              {item.icon}
            </span>
            <strong>{item.label}</strong>
            <small>{isActive ? "Selected" : item.subtitle}</small>
          </button>
        );
      })}
    </div>
  );
}

