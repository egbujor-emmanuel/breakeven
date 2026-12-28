/** Four people who each know one corner of Bittensor. Written before any hidden bug was chosen. 1 coin = 1000000000 units. */
import type { List } from '../engine/src/list.ts'
const S = 'subtensorModule.',
  L = 'lending.',
  C = 'crowdloan.'
export const SPECIALISTS: Record<string, { menu: RegExp; seeds: List[] }> = {
  staking: {
    menu: /Stake|stake|unstake|burnAlpha|recycleAlpha|lock|Lock|transfer/,
    seeds: [
      [
        ['Eve', S + 'removeStakeFullLimit', '@Eve_hk', 2, null],
        ['wait', 7],
        ['Eve', S + 'addStake', '@Eve_hk', 2, 1000000007],
        ['wait', 7],
      ],
      [
        ['Dave', S + 'lockStake', '@Dave_hk', 2, 9000000000],
        ['wait', 2],
        ['Dave', S + 'removeStake', '@Dave_hk', 2, 70000000000],
        ['Dave', S + 'moveLock', '@Eve_hk', 2],
        ['wait', 12],
      ],
      [
        ['Charlie', S + 'swapStakeLimit', '@Charlie_hk', 2, 3, 20000000000, 1, true],
        ['Charlie', S + 'unstakeAll', '@Charlie_hk'],
        ['wait', 7],
      ],
      [
        ['Dave', S + 'transferStake', '@Ferdie', '@Dave_hk', 2, 3, 5000000001],
        ['Ferdie', S + 'removeStake', '@Dave_hk', 3, 1000000000],
        ['wait', 7],
        ['Ferdie', S + 'unstakeAllAlpha', '@Dave_hk'],
        ['wait', 7],
      ],
      [
        ['Ferdie', S + 'addStakeBurn', '@Eve_hk', 2, 3000000000, null],
        ['Ferdie', S + 'addStakeAndLock', '@Eve_hk', 2, 4000000000, null, true],
        ['Eve', S + 'burnAlpha', '@Eve_hk', 999999999, 2],
        ['Eve', S + 'recycleAlpha', '@Eve_hk', 1, 3],
        ['wait', 8],
      ],
    ],
  },
  lending: {
    menu: /^lending|addStake|removeStake$/,
    seeds: [
      [
        ['Eve', L + 'openShort', 2, 300000000, 200000000000, 0],
        ['wait', 8],
        ['Eve', L + 'closeShort', 2, 900000000000],
        ['wait', 7],
      ],
      [
        ['Dave', L + 'openLong', 2, 12000000000, 30000000000, '@Dave_hk'],
        ['wait', 8],
        ['Dave', L + 'closeLong', 2],
        ['wait', 7],
      ],
      [
        ['Dave', L + 'openBuyLong', 2, 12000000000, 30000000000, '@Dave_hk', 0],
        ['wait', 8],
        ['Ferdie', S + 'addStake', '@Eve_hk', 2, 400000000000],
        ['Dave', L + 'closeBuyLongV2', 2, 900000000000],
        ['wait', 7],
      ],
      [
        ['Eve', L + 'openShort', 3, 2500000000, 200000000000, 0],
        ['Ferdie', S + 'addStake', '@Eve_hk', 3, 900000000000],
        ['wait', 20],
      ],
      [
        ['Ferdie', L + 'openShortWithRootStake', 2, 300000000, 200000000000, 0, '@Alice_hk'],
        ['wait', 14],
        ['Ferdie', L + 'closeShort', 2, 900000000000],
        ['wait', 7],
      ],
    ],
  },
  rewards: {
    menu: /Children|Take|claim|asket|oot|Weights|triggerEpoch|setTempo|ollateral|AutoStake|AutoParent/,
    seeds: [
      [
        ['Charlie', S + 'setChildren', '@Charlie_hk', 2, [['9223372036854775807', '@Dave_hk']]],
        ['Dave', S + 'setChildkeyTake', '@Dave_hk', 2, 5000],
        ['wait', 16],
      ],
      [
        ['Dave_hk', S + 'setWeights', 2, [1, 2, 3], [65535, 30000, 7], 0],
        ['Eve_hk', S + 'setWeights', 2, [1, 2], [1, 65535], 0],
        ['wait', 16],
      ],
      [
        ['Ferdie', S + 'stakeIntoBasket', '@Alice_hk', 20000000000],
        ['wait', 8],
        ['Ferdie', S + 'claimRoot', [2, 3]],
        ['Ferdie', S + 'redeemBasket', '@Alice_hk', null, 0],
        ['wait', 8],
      ],
      [
        ['Alice', S + 'claimRootWithHotkey', '@Alice_hk'],
        ['Alice', S + 'swapBasket', '@Alice_hk', 0, 2, 20000000000, 0],
        ['Alice', S + 'removeStake', '@Alice_hk', 0, 40000000000],
        ['wait', 14],
      ],
      [
        ['Eve', S + 'addCollateral', 2, '@Eve_hk', 3000000000, 1],
        ['Eve', S + 'setMinCollateral', 2, '@Eve_hk', 1000000000],
        ['Alice', S + 'setColdkeyAutoStakeHotkey', 2, '@Eve_hk'],
        ['wait', 14],
      ],
    ],
  },
  lifecycle: {
    menu: /egister|swapHotkey|oldkey|dissolve|Dissolve|crowdloan|Lease|startCall|disassociate|setTempo/,
    seeds: [
      [
        ['Eve', S + 'swapHotkeyV2', '@Eve_hk', '@Eve_h2', null, false],
        ['wait', 8],
        ['Eve', S + 'removeStake', '@Eve_h2', 2, 3000000000],
        ['wait', 7],
      ],
      [
        ['Dave', S + 'swapHotkey', '@Dave_hk', '@Dave_h2', 2],
        ['wait', 14],
      ],
      [
        ['Ferdie', S + 'registerNetwork', '@Ferdie_hk'],
        ['Ferdie', S + 'startCall', 4],
        ['Eve', S + 'addStake', '@Eve_hk', 4, 5000000000],
        ['wait', 8],
        ['Eve', S + 'burnedRegister', 4, '@Eve_hk'],
        ['wait', 10],
      ],
      [
        ['Alice', S + 'registerNetwork', '@Alice_h2'],
        ['wait', 10],
        ['Eve', S + 'addStake', '@Eve_hk', 3, 5000000000],
        ['wait', 7],
      ],
      [
        ['Eve', C + 'create', 20000000000, 100000000, 60000000000, 60000, null, '@Dave'],
        ['Ferdie', C + 'contribute', 0, 90000000000],
        ['Eve', C + 'finalize', 0],
        ['wait', 7],
      ],
    ],
  },
}
