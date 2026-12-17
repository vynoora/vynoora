export const complaintStatuses = { new: 'Nouvelle', in_progress: 'En cours', resolved: 'Résolue' }

export function complaintDetails(input) {
  const limits = { name: 120, phone: 30, city: 120, address: 400, productName: 200, message: 4000 }
  const details = {}
  for (const [field, limit] of Object.entries(limits)) {
    const value = typeof input[field] === 'string' ? input[field].trim() : ''
    if (!value || value.length > limit) throw new Error('Complétez tous les champs et respectez leur longueur maximale.')
    details[field] = value
  }
  if (!/^[+\d\s().-]+$/.test(details.phone) || details.phone.replace(/\D/g, '').length < 9) throw new Error('Renseignez un numéro de téléphone valide.')
  return details
}
