import { getRegistrationCategoryByType } from "@/lib/registration/categories";

export function registrationLabel(type: string, t: (key: string) => string): string {
  const category = getRegistrationCategoryByType(type);
  return category ? t(`home.community.roles.${category.roleKey}.title`) : type;
}
