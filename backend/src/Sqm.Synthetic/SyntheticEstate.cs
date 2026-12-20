using System.Globalization;
using System.Text;

namespace Sqm.Synthetic;

/// <summary>What to make.</summary>
/// <param name="Subscribers">Subscribers on the first day.</param>
/// <param name="Days">Daily change files, the first being the initial load.</param>
/// <param name="Start">The first file's business date.</param>
/// <param name="Seed">The same seed writes the same bytes.</param>
/// <param name="UnknownDevice">The share of new bindings whose handset the source does not know (IMEI 000000).</param>
/// <param name="OddImei">The share carrying an IMEI of the wrong length, which the import keeps with a warning.</param>
/// <param name="DailyChurn">The share of subscribers something happens to each day.</param>
public sealed record SyntheticOptions(
    int Subscribers = 2_000,
    int Days = 14,
    DateOnly? Start = null,
    int Seed = 1,
    double UnknownDevice = 0.05,
    double OddImei = 0.002,
    double DailyChurn = 0.01)
{
    /// <summary>Inclusive interval of the feed defect. Leave both unset for ordinary files.</summary>
    public DateOnly? ShiftFrom { get; init; }
    public DateOnly? ShiftTo { get; init; }

    internal bool ValidShift => (ShiftFrom is null && ShiftTo is null)
        || (ShiftFrom is { } from && ShiftTo is { } to && from >= FirstDay && from <= to
            && to.DayNumber - FirstDay.DayNumber < Days);

    /// <summary>The first business date.</summary>
    public DateOnly FirstDay => Start ?? new DateOnly(2026, 1, 1);
}

/// <summary>A handset model in the synthetic catalogue.</summary>
internal sealed record SyntheticModel(
    string Tac,
    string Brand,
    string Model,
    string DeviceType,
    DateOnly Allocated,
    bool DualSim,
    bool TwinTac,
    bool ESim,
    bool FiveG,
    bool Ntn,
    string OperatingSystem,
    int Weight)
{
    /// <summary>The second radio's TAC: the same for serial+1 pairing, +100 for a twin-TAC maker.</summary>
    public string SecondTac => TwinTac ? (long.Parse(Tac, CultureInfo.InvariantCulture) + 100).ToString("D8", CultureInfo.InvariantCulture) : Tac;
}

/// <summary>One binding: a number, a SIM, a handset (CLAUDE.md, counting rules).</summary>
internal readonly record struct Binding(string Msisdn, string Imsi, string Imei);

/// <summary>What was written.</summary>
public sealed record SyntheticOutput(string TacFile, IReadOnlyList<string> DailyFiles, int Models, long Rows);

/// <summary>
/// A synthetic SIM and handset estate for a test bed: a TAC catalogue and daily change files in the formats
/// the import reads, with nothing taken from real data (MCI red line FR-NSM-204/00 1-3 row 2, ADR-031).
/// </summary>
/// <remarks>
/// <para>
/// <b>Recognisably not real.</b> Every IMSI is on MCC 001, MNC 01 - ITU's test network (E.212), which no
/// operator's SIM carries - so a row from these files cannot be mistaken for a subscriber. Numbers are drawn
/// from one block, <see cref="MsisdnPrefix"/>, chosen to be easy to see; no block of a real numbering plan is
/// guaranteed unused, and nothing is attached to a number but the synthetic SIM and handset. Brands are
/// fictional; TACs start 35, a reporting body GSMA has, so the import counts them as handsets (ADR-020).
/// </para>
/// <para>
/// <b>Shaped like the estate.</b> Dual-SIM handsets pair their two IMEIs both ways the real data shows -
/// serial + 1 within one TAC, and a twin TAC (+100) with the same serial - and a share of them carry a second
/// subscriber. Each day some subscribers change handset, swap SIM, leave or join; a share of new bindings has
/// the unknown-device IMEI 000000 and a few an IMEI of the wrong length, as delivered files do.
/// </para>
/// </remarks>
public static class SyntheticEstate
{
    /// <summary>MCC 001 and MNC 01: the test network.</summary>
    public const string ImsiPrefix = "00101";

    /// <summary>The block every synthetic number is drawn from.</summary>
    public const string MsisdnPrefix = "98990";

    /// <summary>The source's IMEI for a handset it does not know.</summary>
    public const string UnknownImei = "000000";

    /// <summary>The 26 columns of a GSMA TAC export, as the import declares them.</summary>
    public static readonly string[] TacColumns =
    [
        "tac", "manufacturer", "modelName", "marketingName", "brandName", "allocationDate",
        "lastUpdatedDate", "organisationId", "deviceType", "bluetooth", "nfc", "wlan",
        "authenticatedIMSEmergencyCallSupport", "unauthenticatedIMSEmergencyCallSupport",
        "imsEmergencyCallWithoutUICC", "removableUICC", "removableEUICC", "nonremovableUICC",
        "nonremovableEUICC", "networkSpecificIdentifier", "ntnConnectivity", "simSlot",
        "imeiQuantity", "operatingSystem", "oem", "bandDetails",
    ];

    private static readonly string[] Brands = ["Northwind", "Contoso", "Fabrikam", "Tailspin", "Litware"];

    /// <summary>Writes the TAC catalogue and the daily files into a directory.</summary>
    public static SyntheticOutput Write(string directory, SyntheticOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentOutOfRangeException.ThrowIfLessThan(options.Subscribers, 1);
        ArgumentOutOfRangeException.ThrowIfLessThan(options.Days, 1);

        if (!options.ValidShift)
        {
            throw new ArgumentException("Supply both shift dates in order within the generated days.", nameof(options));
        }

        Directory.CreateDirectory(directory);

#pragma warning disable CA5394 // Synthetic test data from a seed, so the same seed writes the same files: not security.
        var random = new Random(options.Seed);
#pragma warning restore CA5394

        var catalogue = Catalogue(random);
        var tacFile = Path.Combine(directory, $"DeviceDatabase_TAC_synthetic_{options.FirstDay:yyyyMMdd}.csv");
        File.WriteAllLines(tacFile, TacLines(catalogue), new UTF8Encoding(false));

        var estate = new Estate(random, catalogue, options);
        var files = new List<string>();
        var shifted = new List<Binding>();
        long rows = 0;

        for (var day = 0; day < options.Days; day++)
        {
            var changes = day == 0 ? estate.InitialLoad() : estate.NextDay();
            var date = options.FirstDay.AddDays(day);
            // Keep the clean estate and its random sequence intact. A spurious binding sits
            // beside a real one for a day. Retire the last batch on the first recovery day.
            var cleanRows = changes.Count;
            changes.AddRange(shifted.Select(binding => (binding, "remove")));
            shifted.Clear();
            if (date >= options.ShiftFrom && date <= options.ShiftTo)
            {
                // In steady state each extra add has a removal. Two per eight clean rows
                // gives 20% of the final file, with a smaller first and recovery day.
                estate.ShiftedBindings(shifted, Math.Max(1, (cleanRows + 4) / 8), day);
                changes.AddRange(shifted.Select(binding => (binding, "add")));
            }

            var path = Path.Combine(directory, $"SQM_{date:yyyyMMdd}.csv");

            using (var writer = new StreamWriter(path, false, new UTF8Encoding(false)))
            {
                writer.NewLine = "\n";
                writer.WriteLine("msisdn,imsi,imei,label");
                foreach (var (binding, label) in changes)
                {
                    writer.WriteLine($"{binding.Msisdn},{binding.Imsi},{binding.Imei},{label}");
                    rows++;
                }
            }

            files.Add(path);
        }

        return new SyntheticOutput(tacFile, files, catalogue.Count, rows);
    }

    /// <summary>Forty models across five fictional brands, popularity falling away like a real market's.</summary>
    internal static IReadOnlyList<SyntheticModel> Catalogue(Random random)
    {
        ArgumentNullException.ThrowIfNull(random);

        var models = new List<SyntheticModel>();
        var used = new HashSet<string>(StringComparer.Ordinal);

        for (var i = 0; i < 40; i++)
        {
            var brand = Brands[i % Brands.Length];
            string tac;
            do
            {
#pragma warning disable CA5394 // Synthetic test data from a seed.
                tac = "35" + random.Next(100_000, 899_000).ToString("D6", CultureInfo.InvariantCulture);
#pragma warning restore CA5394
            }
            while (!used.Add(tac) || !used.Add((long.Parse(tac, CultureInfo.InvariantCulture) + 100).ToString("D8", CultureInfo.InvariantCulture)));

            var type = (i % 25) switch
            {
                < 19 => "Smartphone",
                < 21 => "Feature phone",
                22 => "Tablet",
                23 => "IoT Device",
                _ => "Modem",
            };

            var smartphone = type == "Smartphone";
            models.Add(new SyntheticModel(
                tac,
                brand,
                $"{brand} {(smartphone ? "S" : type[0].ToString())}{10 + i}",
                type,
                new DateOnly(2014 + (i % 12), 1 + (i % 12), 1 + (i % 27)),
                DualSim: smartphone && i % 4 != 0,
                TwinTac: brand is "Contoso" or "Tailspin",
                ESim: smartphone && i % 3 == 0,
                FiveG: smartphone && i >= 15,
                Ntn: smartphone && i % 13 == 0,
                OperatingSystem: smartphone ? (i % 5 == 1 ? "Proprietary" : "Android") : "Proprietary",
                Weight: Math.Max(1, 400 / (i + 2))));
        }

        return models;
    }

    /// <summary>The catalogue as a GSMA export: a header of the 26 columns, then one record per TAC.</summary>
    internal static IEnumerable<string> TacLines(IReadOnlyList<SyntheticModel> catalogue)
    {
        yield return string.Join(',', TacColumns);

        foreach (var m in catalogue)
        {
            yield return Record(m, m.Tac);

            // A twin-TAC maker registers the second radio under a TAC of its own.
            if (m.DualSim && m.TwinTac)
            {
                yield return Record(m, m.SecondTac);
            }
        }
    }

    private static string Record(SyntheticModel m, string tac)
    {
        var allocated = m.Allocated.ToString("dd-MMM-yyyy", CultureInfo.InvariantCulture);
        var bands = (m.FiveG ? "5G NR: n1, n3, n78 | 5G NA Options: 5G-5Series | " : string.Empty)
            + "4G: LTE FDD BAND 1, LTE FDD BAND 3, LTE TDD BAND 40 | 2G/3G: GSM 900,GSM 1800,WCDMA FDD Band 1 | Radio Interface: NONE"
            + (m.Ntn ? " | NTN: E-UTRA B256" : string.Empty);

        string[] fields =
        [
            tac, $"{m.Brand} Devices Ltd", m.Model, m.Model, m.Brand, allocated, allocated, "SYN-" + m.Brand.ToUpperInvariant(),
            m.DeviceType, "Y", m.DeviceType == "Smartphone" ? "Y" : "N", "Y", "Not Known", "Not Known", "Not Known",
            m.DualSim ? "2" : "1", "0", "0", m.ESim ? "1" : "0", "Not Known", m.Ntn ? "3GPP NTN & TN(GSO)" : "Not Known",
            m.DualSim ? "2" : "1", m.DualSim ? "2" : "1", m.OperatingSystem, m.Brand, bands,
        ];

        return string.Join(',', fields.Select(Quote));
    }

    private static string Quote(string field) =>
        field.Contains(',', StringComparison.Ordinal) || field.Contains('"', StringComparison.Ordinal)
            ? "\"" + field.Replace("\"", "\"\"", StringComparison.Ordinal) + "\""
            : field;

    /// <summary>The estate as it stands, changing a day at a time.</summary>
    private sealed class Estate
    {
        private readonly Random _random;
        private readonly IReadOnlyList<SyntheticModel> _catalogue;
        private readonly int _totalWeight;
        private readonly SyntheticOptions _options;
        private readonly Dictionary<string, Binding> _bySubscriber = new(StringComparer.Ordinal);
        private long _nextNumber;
        private long _nextSim;
        private long _nextSerial;

        public Estate(Random random, IReadOnlyList<SyntheticModel> catalogue, SyntheticOptions options)
        {
            _random = random;
            _catalogue = catalogue;
            _totalWeight = catalogue.Sum(m => m.Weight);
            _options = options;
        }

        public List<(Binding Binding, string Label)> InitialLoad()
        {
            var changes = new List<(Binding, string)>();

            for (var i = 0; i < _options.Subscribers; i++)
            {
                foreach (var binding in Join())
                {
                    changes.Add((binding, "add"));
                }
            }

            return changes;
        }

        public List<(Binding Binding, string Label)> NextDay()
        {
            var changes = new List<(Binding, string)>();
            var events = Math.Max(1, (int)Math.Round(_bySubscriber.Count * _options.DailyChurn));

            for (var i = 0; i < events && _bySubscriber.Count > 0; i++)
            {
                var roll = Next(100);
                var number = _bySubscriber.Keys.ElementAt(Next(_bySubscriber.Count));
                var current = _bySubscriber[number];

                if (roll < 50)
                {
                    // A new handset: the old binding ends, a new one begins.
                    var replaced = current with { Imei = NewImei(PickModel(), second: false) };
                    changes.Add((current, "remove"));
                    changes.Add((replaced, "add"));
                    _bySubscriber[number] = replaced;
                }
                else if (roll < 70)
                {
                    // A SIM swap: the same number and handset, a new SIM.
                    var swapped = current with { Imsi = NewImsi() };
                    changes.Add((current, "remove"));
                    changes.Add((swapped, "add"));
                    _bySubscriber[number] = swapped;
                }
                else if (roll < 85)
                {
                    changes.Add((current, "remove"));
                    _bySubscriber.Remove(number);
                }
                else
                {
                    foreach (var binding in Join())
                    {
                        changes.Add((binding, "add"));
                    }
                }
            }

            return changes;
        }

        /// <summary>A new subscriber - and, on a share of dual-SIM handsets, a second one on the other radio.</summary>
        private IEnumerable<Binding> Join()
        {
            var model = PickModel();
            var serial = NextSerial();
            var first = new Binding(NewNumber(), NewImsi(), Imei(model, serial, second: false));
            _bySubscriber[first.Msisdn] = first;
            yield return first;

            if (model.DualSim && Next(10) == 0)
            {
                var second = new Binding(NewNumber(), NewImsi(), Imei(model, serial, second: true));
                _bySubscriber[second.Msisdn] = second;
                yield return second;
            }
        }

        public void ShiftedBindings(List<Binding> output, int requested, int day)
        {
            // Every synthetic TAC starts with 35. Dropping its 3 gives an unlisted TAC
            // beginning with 5. Putting the 3 back must find *another* number's radio.
            var radios = _bySubscriber.Values.Where(b => b.Imei.Length == 14).ToArray();
            if (radios.Length < 2)
            {
                throw new InvalidOperationException("The shift needs two different numbers with ordinary handsets.");
            }

            for (var i = 0; i < Math.Min(requested, radios.Length); i++)
            {
                var recipient = radios[(i + day) % radios.Length];
                var donor = radios[(i + day + 1 + day % (radios.Length - 1)) % radios.Length];
                output.Add(recipient with { Imei = donor.Imei[1..] + "0" });
            }
        }

        private SyntheticModel PickModel()
        {
            var ticket = Next(_totalWeight);
            foreach (var model in _catalogue)
            {
                ticket -= model.Weight;
                if (ticket < 0)
                {
                    return model;
                }
            }

            return _catalogue[^1];
        }

        private string NewImei(SyntheticModel model, bool second) => Imei(model, NextSerial(), second);

        /// <summary>
        /// Each handset takes two serials - its own and, for a dual-SIM one, its second radio's - so serial + 1
        /// within a TAC is only ever the same handset, never the next one off the line.
        /// </summary>
        private long NextSerial()
        {
            var serial = _nextSerial;
            _nextSerial += 2;
            return serial;
        }

        /// <summary>Fourteen digits, TAC and serial, as delivered files carry them - or the noise they carry.</summary>
        private string Imei(SyntheticModel model, long serial, bool second)
        {
            var noise = _random.NextDouble();
            if (noise < _options.UnknownDevice)
            {
                return UnknownImei;
            }

            if (noise < _options.UnknownDevice + _options.OddImei)
            {
                // Fifteen digits: the check digit a source should have dropped.
                return model.Tac + (serial % 1_000_000).ToString("D6", CultureInfo.InvariantCulture) + "7";
            }

            // Serial + 1 within one TAC, or a twin TAC with the same serial.
            var tac = second ? model.SecondTac : model.Tac;
            var number = second && !model.TwinTac ? serial + 1 : serial;
            return tac + (number % 1_000_000).ToString("D6", CultureInfo.InvariantCulture);
        }

        private string NewNumber() =>
            MsisdnPrefix + (_nextNumber++).ToString("D7", CultureInfo.InvariantCulture);

        private string NewImsi() =>
            ImsiPrefix + (_nextSim++).ToString("D10", CultureInfo.InvariantCulture);

#pragma warning disable CA5394 // Synthetic test data from a seed.
        private int Next(int bound) => _random.Next(bound);
#pragma warning restore CA5394
    }
}
