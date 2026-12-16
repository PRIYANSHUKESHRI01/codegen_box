<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>{{ $certificate->certificate_code }} — AptRun Verified Certificate</title>
    <style>
        @page {
            size: A4 landscape;
            margin: 0;
        }
        * {
            box-sizing: border-box;
        }
        html, body {
            margin: 0;
            padding: 0;
            width: 841pt;
            height: 595pt;
            font-family: 'DejaVu Sans', sans-serif;
            color: #0F172A;
            background-color: #FFFDF7;
        }
        table {
            border-collapse: collapse;
        }
        .watermark-layer {
            position: fixed;
            top: 22pt;
            left: 22pt;
            width: 797pt;
            height: 551pt;
            z-index: 0;
        }
        .outer-sheet {
            width: 796pt;
            height: 550pt;
            margin: 22pt auto 0 auto;
            border: 3.5pt solid #0B1D3A;
            background-color: transparent;
            position: relative;
            z-index: 2;
        }
        .inner-sheet {
            width: 100%;
            height: 534pt;
            border: 1.5pt solid #C89B3C;
            background-color: transparent;
        }
        .eyebrow {
            font-size: 8.5pt;
            font-weight: bold;
            letter-spacing: 2.2pt;
            text-transform: uppercase;
            color: #0284C7;
        }
        .cert-banner {
            font-family: 'DejaVu Serif', Georgia, serif;
            font-size: 27pt;
            font-weight: bold;
            letter-spacing: 0.6pt;
            color: #0B1D3A;
            margin: 4pt 0 2pt 0;
        }
        .sub-banner {
            font-size: 8.4pt;
            letter-spacing: 2.4pt;
            text-transform: uppercase;
            color: #9A7222;
            font-weight: bold;
            margin: 0;
        }
        .presented-label {
            font-size: 8.5pt;
            letter-spacing: 2pt;
            text-transform: uppercase;
            color: #64748B;
            margin-top: 12pt;
            margin-bottom: 4pt;
        }
        .recipient-name {
            font-family: 'DejaVu Serif', Georgia, serif;
            font-size: 27.5pt;
            font-weight: bold;
            color: #0B1D3A;
            margin: 0;
            padding: 0 20pt 5pt 20pt;
            border-bottom: 1.6pt solid #C89B3C;
            display: inline-block;
        }
        .recipient-meta {
            font-size: 9.2pt;
            color: #334155;
            margin-top: 6pt;
        }
        .id-chip {
            font-family: 'DejaVu Sans Mono', monospace;
            font-size: 8.2pt;
            font-weight: bold;
            color: #0B1D3A;
            background-color: transparent;
            border: 0.9pt solid #C89B3C;
            padding: 1.5pt 6pt;
            border-radius: 3pt;
        }
        .achievement-label {
            font-size: 9.4pt;
            color: #475569;
            margin-top: 12pt;
            margin-bottom: 4pt;
        }
        .cert-title {
            font-size: 16.5pt;
            font-weight: bold;
            color: #0B1D3A;
            margin: 0;
        }
        .program-line {
            font-size: 10pt;
            font-weight: bold;
            color: #0284C7;
            margin-top: 3pt;
        }
        .desc-line {
            font-size: 8.8pt;
            line-height: 1.42;
            color: #475569;
            margin: 6pt auto 0 auto;
            width: 82%;
        }
        .score-badge {
            display: inline-block;
            margin-top: 8pt;
            padding: 3.5pt 14pt;
            background-color: transparent;
            border: 1pt solid #C89B3C;
            border-radius: 999pt;
            font-size: 8.6pt;
            font-weight: bold;
            color: #0B1D3A;
        }
        .sig-line {
            border-top: 1pt solid #0B1D3A;
            width: 195pt;
            padding-top: 4pt;
            font-size: 8.2pt;
            font-weight: bold;
            color: #0B1D3A;
        }
        .sig-sub {
            font-size: 7.2pt;
            color: #64748B;
            margin-top: 1.5pt;
        }
        .ledger-card {
            width: 100%;
            background-color: transparent;
        }
        .ledger-hdr {
            border-bottom: 1pt solid #C89B3C;
            color: #9A7222;
            font-size: 6.8pt;
            font-weight: bold;
            letter-spacing: 1.4pt;
            text-transform: uppercase;
            padding: 0 0 3.5pt 0;
            text-align: left;
        }
        .ledger-lbl {
            font-size: 7.2pt;
            color: #64748B;
            font-weight: bold;
            padding: 2.5pt 6pt 1.5pt 0;
            text-align: left;
            white-space: nowrap;
        }
        .ledger-val {
            font-family: 'DejaVu Sans Mono', monospace;
            font-size: 7.4pt;
            font-weight: bold;
            color: #0B1D3A;
            padding: 2.5pt 0 1.5pt 4pt;
            text-align: right;
            white-space: nowrap;
        }
    </style>
</head>
<body>
    @if(!empty($watermarkUri))
        <img src="{{ $watermarkUri }}" alt="" class="watermark-layer">
    @endif

    <table class="outer-sheet" cellpadding="0" cellspacing="0">
        <tr>
            <td style="padding: 5pt; vertical-align: top;">
                <table class="inner-sheet" cellpadding="0" cellspacing="0">
                    {{-- Row 1: Top Header Crest + Verified Credential Pill SVG --}}
                    <tr>
                        <td style="padding: 16pt 26pt 8pt 26pt; vertical-align: top; height: 54pt;">
                            <table style="width: 100%;" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td style="width: 58%; vertical-align: middle; text-align: left;">
                                        @if(!empty($logo))
                                            <img src="{{ $logo }}" alt="AptRun" style="height: 22pt; width: auto;">
                                        @else
                                            <span style="font-size: 16pt; font-weight: bold; color: #0B1D3A;">APTRUN</span>
                                        @endif
                                        <div style="font-size: 7pt; color: #64748B; margin-top: 2.5pt;">
                                            A Product of {{ config('brand.parent', 'Mellow Vault') }} &middot; {{ config('brand.legal_entity', 'PRAYUKTI DEVELOPMENT PRIVATE LIMITED') }}
                                        </div>
                                    </td>
                                    <td style="width: 42%; vertical-align: middle; text-align: right;">
                                        @if(!empty($verifiedBadgeUri))
                                            <img src="{{ $verifiedBadgeUri }}" alt="Verified Authentic Credential" style="height: 31pt; width: auto;">
                                        @endif
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {{-- Row 2: Centerpiece Content --}}
                    <tr>
                        <td style="padding: 2pt 30pt 4pt 30pt; vertical-align: middle; text-align: center;">
                            <div class="eyebrow">{{ $certificate->categoryLabel() }}</div>
                            <h1 class="cert-banner">Certificate of Achievement</h1>
                            <p class="sub-banner">Official Verified Credential Record</p>

                            <div class="presented-label">This is proudly presented to</div>
                            <div>
                                <span class="recipient-name">{{ $certificate->recipient_name }}</span>
                            </div>

                            <div class="recipient-meta">
                                @if(!empty($certificate->college_name))
                                    <span style="font-weight: bold; color: #1E293B;">{{ $certificate->college_name }}</span>
                                @endif
                                @if(!empty($certificate->college_name) && !empty($certificate->recipient_aptrun_id))
                                    <span> &nbsp;&middot;&nbsp; </span>
                                @endif
                                @if(!empty($certificate->recipient_aptrun_id))
                                    <span class="id-chip">{{ $certificate->recipient_aptrun_id }}</span>
                                @endif
                            </div>

                            <div class="achievement-label">in recognition of verified distinction and milestone completion for</div>
                            <h2 class="cert-title">{{ $certificate->title }}</h2>

                            @if(!empty($certificate->program_name))
                                <div class="program-line">{{ $certificate->program_name }}</div>
                            @endif

                            @if(!empty($certificate->description))
                                <p class="desc-line">{{ \Illuminate\Support\Str::limit($certificate->description, 220) }}</p>
                            @endif

                            @if(!empty($certificate->grade_or_score))
                                <div>
                                    <span class="score-badge">&#10003; Verified Result: {{ $certificate->grade_or_score }}</span>
                                </div>
                            @endif
                        </td>
                    </tr>

                    {{-- Row 3: Authentic Signatory + Gold AptRun Seal + Two-Column Registry Ledger --}}
                    <tr>
                        <td style="padding: 6pt 26pt 14pt 26pt; vertical-align: bottom; height: 112pt;">
                            <table style="width: 100%; border-top: 0.9pt solid #E2E8F0;" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td style="width: 34%; vertical-align: bottom; padding-top: 4pt; text-align: left;">
                                        <div style="width: 195pt; text-align: center;">
                                            @if(!empty($signatureUri))
                                                <div style="text-align: center; margin-bottom: 2pt;">
                                                    <img src="{{ $signatureUri }}" alt="AptRun Authority Signature" style="height: 54pt; width: auto; max-width: 165pt;">
                                                </div>
                                            @endif
                                            <div class="sig-line" style="text-align: center;">AptRun Credential Authority</div>
                                            <div class="sig-sub" style="text-align: center;">Director of Assessments &amp; Mellow Vault Verification</div>
                                        </div>
                                    </td>
                                    <td style="width: 24%; vertical-align: middle; padding-top: 6pt; text-align: center;">
                                        @if(!empty($sealUri))
                                            <img src="{{ $sealUri }}" alt="Official AptRun Seal" style="width: 86pt; height: 86pt;">
                                        @endif
                                    </td>
                                    <td style="width: 42%; vertical-align: bottom; padding-top: 8pt;">
                                        <table class="ledger-card" cellpadding="0" cellspacing="0">
                                            <tr>
                                                <td colspan="2" class="ledger-hdr">Verification Record</td>
                                            </tr>
                                            <tr>
                                                <td class="ledger-lbl" style="padding-top: 4.5pt;">Certificate ID</td>
                                                <td class="ledger-val" style="padding-top: 4.5pt;">{{ $certificate->certificate_code }}</td>
                                            </tr>
                                            @if(!empty($certificate->recipient_aptrun_id))
                                            <tr>
                                                <td class="ledger-lbl">AptRun User ID</td>
                                                <td class="ledger-val">{{ $certificate->recipient_aptrun_id }}</td>
                                            </tr>
                                            @endif
                                            <tr>
                                                <td class="ledger-lbl">Issued Date</td>
                                                <td class="ledger-val">{{ $issuedDisplay }}</td>
                                            </tr>
                                            <tr>
                                                <td class="ledger-lbl">Verify Link</td>
                                                <td class="ledger-val" style="color: #0284C7;">{{ $verifyDisplayUrl }}</td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
