namespace Sqm.Integration.Tests;

/// <summary>
/// The classes that use the development ClickHouse - scratch databases and the real store - run one at a time,
/// and alone: after every collection that runs in parallel has finished.
/// </summary>
/// <remarks>
/// <para>
/// One at a time they always ran, sharing this collection's name. Alone they did not: the collection started with
/// the parallel ones, and its real-data statements take most of the laptop. Measured on 2026-11-29 from
/// <c>system.query_log</c> during a full run: statements of 14 to 26 threads, one needing 574 CPU-seconds, one
/// reading 3.4 GiB from disk, against a server of 5.2 GiB.
/// </para>
/// <para>
/// What that did, in three full runs on 2026-11-28 and 2026-11-29, each failing two to four of these tests and
/// each passing alone: the filtered breakdown by subscribers, 1.7 s alone with about 14 CPU-seconds, took 10.8 to
/// 18 s beside the parallel collections - the identity tests' Argon2 among them - waiting up to 24 s for a CPU,
/// past its 10 s budget. And once one statement outran its client's timeout it went on: ClickHouse noticed the
/// closed connection 80 to 90 s later, or stopped the statement only when the server ran out of memory, and the
/// next test's statement, run on top of it, failed the same way.
/// </para>
/// </remarks>
[CollectionDefinition("clickhouse-scratch", DisableParallelization = true)]
public sealed class ClickHouseScratch;
