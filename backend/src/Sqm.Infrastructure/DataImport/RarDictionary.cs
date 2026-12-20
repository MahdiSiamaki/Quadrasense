using Sqm.Application.DataImport;

namespace Sqm.Infrastructure.DataImport;

/// <summary>Read the RAR 5 compression fields before the decoder can allocate its window.</summary>
/// <remarks>
/// RARLAB technote.htm, common block and file/service headers. No buffers of a size supplied by
/// the archive. SharpCompress still checks the archive itself, including split and encrypted files.
/// </remarks>
internal static class RarDictionary
{
    // Four times the 32 MiB used by the catalogues. Leave room in the API for other uploads.
    private const int Limit = 128 << 20;

    internal static void Check(Stream file, string name)
    {
        Span<byte> signature = stackalloc byte[8];
        file.ReadExactly(signature);
        if (!signature.SequenceEqual("Rar!\x1a\x07\x01\0"u8))
        {
            return; // RAR 4 has a different layout and a much smaller dictionary.
        }

        var length = file.Length;
        while (file.Position < length)
        {
            Skip(file, 4, length); // header CRC
            var size = Number(file, Math.Min(file.Position + 3, length));
            var end = checked(file.Position + size);
            if (end > length)
            {
                throw new InvalidDataException();
            }

            var kind = Number(file, end);
            if (kind is 4 or 5)
            {
                return; // encrypted headers or end of archive
            }

            var flags = Number(file, end);
            if ((flags & 1) != 0)
            {
                _ = Number(file, end); // extra area, included in header size
            }

            var packed = (flags & 2) != 0 ? Number(file, end) : 0;
            if (kind is 2 or 3)
            {
                var fields = Number(file, end);
                _ = Number(file, end); // unpacked length
                _ = Number(file, end); // attributes
                if ((fields & 2) != 0) Skip(file, 4, end); // mtime
                if ((fields & 4) != 0) Skip(file, 4, end); // data CRC
                var info = Number(file, end);
                var version = info & 63;
                if (version > 1)
                {
                    throw new InvalidDataException();
                }

                var window = (128L << 10) << (int)((info >> 10) & 31);
                if (version == 1)
                {
                    window += window / 32 * ((info >> 15) & 31);
                }

                if (window > Limit)
                {
                    throw ArchiveEntryStream.TooMuchMemory(name, new InvalidDataException());
                }
            }

            file.Position = end;
            Skip(file, packed, length);
        }
    }

    private static void Skip(Stream file, long bytes, long end)
    {
        if (bytes > end - file.Position)
        {
            throw new InvalidDataException();
        }

        file.Position += bytes;
    }

    private static long Number(Stream file, long end)
    {
        long value = 0;
        for (var shift = 0; shift < 63 && file.Position < end; shift += 7)
        {
            var b = file.ReadByte();
            if (b < 0) break;
            value |= (long)(b & 127) << shift;
            if (b < 128) return value;
        }

        throw new InvalidDataException();
    }
}
