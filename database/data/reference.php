<?php

/*
 * Reference data carried over from the Python project (config/*.csv), plus the
 * Bank Indonesia PIHPS ids and WFP commodity names checked on 2026-12-17.
 */

return [
    'provinces' => [
        ['bps_code' => '12', 'name' => 'Sumatera Utara', 'iso_code' => 'ID-SU', 'bi_province_id' => 2],
        ['bps_code' => '32', 'name' => 'Jawa Barat', 'iso_code' => 'ID-JB', 'bi_province_id' => 12],
        ['bps_code' => '33', 'name' => 'Jawa Tengah', 'iso_code' => 'ID-JT', 'bi_province_id' => 14],
        ['bps_code' => '35', 'name' => 'Jawa Timur', 'iso_code' => 'ID-JI', 'bi_province_id' => 16],
        ['bps_code' => '51', 'name' => 'Bali', 'iso_code' => 'ID-BA', 'bi_province_id' => 17],
        ['bps_code' => '64', 'name' => 'Kalimantan Timur', 'iso_code' => 'ID-KI', 'bi_province_id' => 23],
        ['bps_code' => '73', 'name' => 'Sulawesi Selatan', 'iso_code' => 'ID-SN', 'bi_province_id' => 26],
    ],

    // [province bps, regency bps, name, lat, lon, production hub, BMKG adm4, BI regency id]
    'regions' => [
        ['12', '1271', 'Kota Medan', 3.5952, 98.6722, false, '12.71.01.1001', 4],
        ['12', '1213', 'Kab. Deli Serdang', 3.5499, 98.6833, true, '12.07.01.2001', 454],
        ['32', '3273', 'Kota Bandung', -6.9175, 107.6191, false, '32.73.01.1001', 27],
        ['33', '3374', 'Kota Semarang', -6.9932, 110.4203, false, '33.74.01.1001', 35],
        ['35', '3578', 'Kota Surabaya', -7.2575, 112.7521, false, '35.78.01.1001', 42],
        ['35', '3509', 'Kab. Jember', -8.1689, 113.7020, true, '35.09.01.2001', 45],
        ['51', '5171', 'Kota Denpasar', -8.6705, 115.2126, false, '51.71.01.1001', 50],
        ['73', '7371', 'Kota Makassar', -5.1477, 119.4327, false, '73.71.01.1001', 67],
        ['64', '6471', 'Kota Samarinda', -0.5022, 117.1536, false, '64.72.01.1001', 63],
    ],

    // [name, category, BI id, WFP commodity, seed base price]
    'commodities' => [
        ['Beras Kualitas Bawah I', 'Beras', 'com_1', 'Rice (low quality)', 11500],
        ['Beras Kualitas Bawah II', 'Beras', 'com_2', null, 12000],
        ['Beras Kualitas Medium I', 'Beras', 'com_3', 'Rice (medium quality)', 13500],
        ['Beras Kualitas Medium II', 'Beras', 'com_4', null, 13000],
        ['Beras Kualitas Super I', 'Beras', 'com_5', 'Rice (high quality)', 15500],
        ['Beras Kualitas Super II', 'Beras', 'com_6', null, 15000],
        ['Daging Ayam Ras Segar', 'Daging Ayam', 'com_7', 'Meat (chicken)', 38000],
        ['Daging Sapi Kualitas 1', 'Daging Sapi', 'com_8', 'Meat (beef, first quality)', 135000],
        ['Daging Sapi Kualitas 2', 'Daging Sapi', 'com_9', 'Meat (beef, second quality)', 125000],
        ['Telur Ayam Ras Segar', 'Telur Ayam', 'com_10', 'Eggs (broiler)', 29000],
        ['Bawang Merah Ukuran Sedang', 'Bawang Merah', 'com_11', 'Onions (shallot, medium)', 32000],
        ['Bawang Putih Ukuran Sedang', 'Bawang Putih', 'com_12', 'Garlic (medium)', 38000],
        ['Cabai Merah Besar', 'Cabai Merah', 'com_13', 'Chili (red, large)', 45000],
        ['Cabai Merah Keriting', 'Cabai Merah', 'com_14', 'Chili (red, curly)', 42000],
        ['Cabai Rawit Hijau', 'Cabai Rawit', 'com_15', "Chili (bird's eye, green)", 40000],
        ['Cabai Rawit Merah', 'Cabai Rawit', 'com_16', "Chili (bird's eye, red)", 55000],
        ['Minyak Goreng Curah', 'Minyak Goreng', 'com_17', 'Oil (vegetable, bulk)', 16000],
        ['Minyak Goreng Kemasan Bermerk 1', 'Minyak Goreng', 'com_18', 'Oil (vegetable, packaged)', 17500],
        ['Minyak Goreng Kemasan Bermerk 2', 'Minyak Goreng', 'com_19', null, 19000],
        ['Gula Pasir Kualitas Premium', 'Gula Pasir', 'com_20', 'Sugar (premium)', 18000],
        ['Gula Pasir Lokal', 'Gula Pasir', 'com_21', 'Sugar (local)', 17000],
    ],

    // [source, raw name, regency bps]
    'aliases' => [
        ['PIHPS_MIRROR', 'Kota Medan', '1271'], ['PIHPS_MIRROR', 'Kab. Deli Serdang', '1213'],
        ['PIHPS_MIRROR', 'Kota Bandung', '3273'], ['PIHPS_MIRROR', 'Kota Semarang', '3374'],
        ['PIHPS_MIRROR', 'Kota Surabaya', '3578'], ['PIHPS_MIRROR', 'Kab. Jember', '3509'],
        ['PIHPS_MIRROR', 'Kota Denpasar', '5171'], ['PIHPS_MIRROR', 'Kota Makassar', '7371'],
        ['PIHPS_MIRROR', 'Kota Samarinda', '6471'],
        ['PIHPS_MIRROR', 'Medan', '1271'], ['PIHPS_MIRROR', 'Deli Serdang', '1213'],
        ['PIHPS_MIRROR', 'Bandung', '3273'], ['PIHPS_MIRROR', 'Semarang', '3374'],
        ['PIHPS_MIRROR', 'Surabaya', '3578'], ['PIHPS_MIRROR', 'Jember', '3509'],
        ['PIHPS_MIRROR', 'Denpasar', '5171'], ['PIHPS_MIRROR', 'Makassar', '7371'],
        ['PIHPS_MIRROR', 'Samarinda', '6471'],
        ['WFP', 'KOTA MEDAN', '1271'], ['WFP', 'KOTA BANDUNG', '3273'], ['WFP', 'KOTA SEMARANG', '3374'],
        ['WFP', 'KOTA SURABAYA', '3578'], ['WFP', 'JEMBER', '3509'], ['WFP', 'KOTA DENPASAR', '5171'],
        ['WFP', 'KOTA MAKASSAR', '7371'], ['WFP', 'KOTA SAMARINDA', '6471'],
    ],
];
