// Intentional input distances shared by deterministic tests, live play and replay export.
// Never alter car position, time or speed. The lower run omits nitro to cover the free choice.
export const script=(high=true)=>[
  ...(high?[[46,'nitro']]:[]),
  [78,'jump'],[110,'left'],[171,'right'],[266,'left'],[341,'right'],[409,'jump'],
  [514,'left'],[632,'jump'],[660,'right'],[726,'right'],[814,'left'],
  ...(high?[[890,'left'],[905,'jump'],[979,'right'],[1009,'left']]:[]),
  [1160,'jump']
];
