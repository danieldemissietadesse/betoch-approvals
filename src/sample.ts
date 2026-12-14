import type { Principal, Records } from './approvals';

export const accounts = [
  { uid: 'owner-01', role: 'owner', email: 'one@example.test' },
  { uid: 'owner-02', role: 'owner', email: 'two@example.test' },
] satisfies Principal[];

export const requests = [
  { id: 'AR-041', property: 'Olive Court', account: accounts[0] },
  { id: 'AR-042', property: 'Linden House', account: accounts[1] },
] as const;

export function sample(): Records {
  return {
    owners: accounts.map((a, i) => ({
      id: 'landlord-' + i,
      authUid: a.uid,
      email: a.email,
      status: 'active',
    })),
    properties: requests.map((r, i) => ({
      id: 'p-' + i,
      name: r.property,
      landlordIds: ['landlord-' + i],
      status: 'active',
    })),
    tickets: [
      {
        id: 'MT-218',
        status: 'active',
        propertyId: 'p-0',
        location: 'Utility room',
        summary:
          'The building’s water pump is leaking. The technician recommends replacing the shaft seal and checking the pressure before restarting the pump.',
        items: [
          { label: 'Pump seal kit', amountMinor: 320000 },
          { label: 'Labour and testing', amountMinor: 100000 },
        ],
      },
      {
        id: 'MT-219',
        status: 'active',
        propertyId: 'p-1',
        location: 'Entrance hall',
        summary:
          'The lobby door no longer closes on its own. The technician recommends a new hydraulic closer and a check of the existing hinges.',
        items: [
          { label: 'Hydraulic door closer', amountMinor: 185000 },
          { label: 'Fitting and alignment', amountMinor: 45000 },
        ],
      },
    ],
    approvals: requests.map((r, i) => ({
      id: r.id,
      targetType: 'ticket',
      targetId: 'MT-' + (218 + i),
      requestedFromRole: 'owner',
      title: i === 0 ? 'Water pump repair' : 'Lobby door repair',
      status: 'pending',
      revision: 1,
    })),
  };
}
