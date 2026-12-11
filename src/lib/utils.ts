import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Joins class names and resolves conflicting Tailwind classes
// (e.g. cn("px-4", "px-8") -> "px-8").
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
