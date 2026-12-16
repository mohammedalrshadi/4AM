export function toUserDto(p) {
  return {
    id: p.id,
    fullName: p.full_name,
    email: p.email,
    matricNo: p.matric_no ?? null,
    role: p.role,
    preferredLanguage: p.preferred_language || 'en',
  };
}
