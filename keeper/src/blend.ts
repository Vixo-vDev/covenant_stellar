/** Reads a Blend v2 pool over Soroban RPC. No keys, no signing, read-only. */

import {
  Address,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { type Curve, supplyRate, toBps, utilisation } from "./rate.js";

export interface Reserve {
  bSupply: bigint;
  bRate: bigint;
  dSupply: bigint;
  dRate: bigint;
  curve: Curve;
  index: number;
  maxUtilBps: number;
}

export interface PoolReading {
  pool: string;
  asset: string;
  reserve: Reserve;
  backstopTake: bigint;
  utilBps: number;
  supplyApyBps: number;
  suppliedUnderlying: bigint;
  borrowedUnderlying: bigint;
  ledger: number;
}

/** A throwaway account, only so the RPC will simulate a read for us. */
async function readerAccount(server: rpc.Server) {
  const kp = Keypair.random();
  await fetch(`https://friendbot.stellar.org/?addr=${kp.publicKey()}`);
  return server.getAccount(kp.publicKey());
}

async function simulate(
  server: rpc.Server,
  account: Awaited<ReturnType<rpc.Server["getAccount"]>>,
  contractId: string,
  fn: string,
  args: ReturnType<typeof Address.prototype.toScVal>[],
  networkPassphrase: string,
) {
  const tx = new TransactionBuilder(account, { fee: "1000000", networkPassphrase })
    .addOperation(new Contract(contractId).call(fn, ...args))
    .setTimeout(60)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(`${fn} failed: ${sim.error}`);
  }
  return scValToNative(sim.result!.retval);
}

export async function readPool(opts: {
  rpcUrl: string;
  pool: string;
  asset: string;
  networkPassphrase?: string;
}): Promise<PoolReading> {
  const networkPassphrase = opts.networkPassphrase ?? Networks.TESTNET;
  const server = new rpc.Server(opts.rpcUrl);
  const account = await readerAccount(server);

  const config = await simulate(server, account, opts.pool, "get_config", [], networkPassphrase);
  const r = await simulate(
    server,
    account,
    opts.pool,
    "get_reserve",
    [new Address(opts.asset).toScVal()],
    networkPassphrase,
  );

  const reserve: Reserve = {
    bSupply: BigInt(r.data.b_supply),
    bRate: BigInt(r.data.b_rate),
    dSupply: BigInt(r.data.d_supply),
    dRate: BigInt(r.data.d_rate),
    index: Number(r.config.index),
    maxUtilBps: Number((BigInt(r.config.max_util) * 10_000n) / 10_000_000n),
    curve: {
      rBase: BigInt(r.config.r_base),
      rOne: BigInt(r.config.r_one),
      rTwo: BigInt(r.config.r_two),
      rThree: BigInt(r.config.r_three),
      utilTarget: BigInt(r.config.util),
      irMod: BigInt(r.data.ir_mod),
    },
  };

  const backstopTake = BigInt(config.bstop_rate);
  const util = utilisation(reserve.bSupply, reserve.bRate, reserve.dSupply, reserve.dRate);
  const latest = await server.getLatestLedger();

  return {
    pool: opts.pool,
    asset: opts.asset,
    reserve,
    backstopTake,
    utilBps: toBps(util),
    supplyApyBps: toBps(supplyRate(reserve.curve, util, backstopTake)),
    suppliedUnderlying: (reserve.bSupply * reserve.bRate) / 1_000_000_000_000n,
    borrowedUnderlying: (reserve.dSupply * reserve.dRate) / 1_000_000_000_000n,
    ledger: latest.sequence,
  };
}
