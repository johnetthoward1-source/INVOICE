import { Product } from '../types';

export interface CatalogEntry {
  sku: string;
  name: string;
  unit: string;
  rate: number;
}

// Complete Eid Brothers Inc price list transcribed verbatim from the uploaded sheet (A003 through Zeina 011).
// Note: Some long descriptions in the original screenshot were clipped at the column border; exact visible text is preserved.
const RAW_CATALOG: CatalogEntry[] = [
  // Slice 1
  { sku: 'A003', name: 'Aqua Life 24 x 500ml', unit: 'Cartoon (ct)', rate: 4.5 },
  { sku: 'A004', name: 'Aqua Life 12 X 1.5L', unit: 'Cartoon (ct)', rate: 4.5 },
  { sku: 'B002', name: 'CCG Baking Powder 8Lb x 6 Tins', unit: 'Cartoon (ct)', rate: 43.0 },
  { sku: 'BIBA 002', name: 'BIBA Margarine Sachets 40 x 250gr', unit: 'Cartoon (ct)', rate: 25.0 },
  { sku: 'Bon003', name: 'Bonlife Sunflower Oil 4 x 5Lt', unit: '', rate: 51.0 },
  { sku: 'C001', name: 'Clora Super Bleach 4 x 4lit', unit: 'Cartoon (ct)', rate: 16.0 },
  { sku: 'C002', name: 'OBST Corn Flakes (Classic) 6 x 1Kg', unit: 'Cartoon (ct)', rate: 21.5 },
  { sku: 'C002.1', name: 'OBST Cornflakes (Classic) 10 x 250gr', unit: 'Cartoon (ct)', rate: 11.5 },
  { sku: 'C002.2', name: 'OBST CornFlakes 54pcs x 50gr', unit: 'Cartoon (ct)', rate: 14.0 },
  { sku: 'C004', name: 'Clora Super Bleach 96 x 150ml', unit: 'Cartoon (ct)', rate: 20.0 },
  { sku: 'C005', name: 'Clora Super Bleach 12 x 1Lt', unit: 'Cartoon (ct)', rate: 14.0 },
  { sku: 'C006', name: 'Clora Super Bleach 24 x 500ml', unit: 'Cartoon (ct)', rate: 14.0 },
  { sku: 'C007', name: 'Ce-Lina Salt 50pouches x 200gr', unit: 'Cartoon (ct)', rate: 3.0 },
  { sku: 'C008', name: 'OBST Corn flakes 10 x 250gr (Honey & Nuts)', unit: '', rate: 15.5 },
  { sku: 'D016', name: 'Diamond Water 24 x 600ml', unit: '', rate: 4.0 },
  { sku: 'D018', name: 'Solo Juice Assorted ( Mix Berries, Orange, Pineapple, Mango)', unit: '', rate: 4.5 },
  { sku: 'E000', name: 'Exeter Corned Beef 24 x 340gr', unit: 'Cartoon (ct)', rate: 76.0 },
  { sku: 'E001', name: 'Exeter Corned Beef 24 x 198gr', unit: 'Cartoon (ct)', rate: 56.0 },
  { sku: 'E009', name: 'Everpack Fluffy Toilete Roll (Family Pack)', unit: 'Cartoon (ct)', rate: 13.0 },
  { sku: 'E015', name: 'Everpack White Knife ..1Ctn x 30Pkt x 100Pcs', unit: 'Cartoon (ct)', rate: 48.0 },
  { sku: 'F008', name: 'Freshly Red Kidney Beans 24 x 400gr', unit: 'Cartoon (ct)', rate: 18.5 },
  { sku: 'F010', name: 'Freshly Mixed Vegetables 24 x 425gr', unit: 'Cartoon (ct)', rate: 17.5 },
  { sku: 'F011.1', name: 'Freshly Luncheon Meat ( Beef) 24 x 200gr', unit: '', rate: 12.0 },
  { sku: 'F011.2', name: 'Freshly Luncheon meat (Chicken) 24 x 200gr', unit: '', rate: 12.0 },
  { sku: 'F011.5', name: 'Freshly Chick Peas 24 x 340g', unit: '', rate: 16.0 },
  { sku: 'F011.6', name: 'Freshly Green Peas 24 x 340gr', unit: '', rate: 16.0 },
  { sku: 'FDaily001', name: 'Kingtox All Insect Killer Spray 24 x 400ml (green)', unit: '', rate: 50.0 },
  { sku: 'FDaily003', name: 'Kingtox Crawling Insects Killer Spray 24 x 400ml', unit: 'Cartoon (ct)', rate: 50.0 },
  { sku: 'FDaily004', name: 'Kingtox Crawling Insects Killer Spray 24 x 600ml (Black)', unit: '', rate: 55.0 },
  { sku: 'FDaily005', name: 'Kingtox Flying Insects Killer Spray 24 x 400ml', unit: 'Cartoon (ct)', rate: 50.0 },
  { sku: 'FDaily006', name: 'Kingtox Flying Insects Killer Spray 24 x 600ml', unit: 'Cartoon (ct)', rate: 55.0 },
  { sku: 'FDaily007', name: 'Kingtox Mosquito Repellent Coil 1 x 60', unit: '', rate: 22.0 },
  { sku: 'FDaily021', name: 'Pulse Body Mist 24 x 250ml', unit: 'Cartoon (ct)', rate: 44.0 },
  { sku: 'FDaily027', name: 'Xclusive Body Spray for Men 24 x 150ml', unit: 'Cartoon (ct)', rate: 35.0 },
  { sku: 'FDaily032', name: 'Frey Air Freshner 48 x 300ml (Oil Base)', unit: 'Cartoon (ct)', rate: 47.0 },
  { sku: 'FDaily045', name: 'Klear Liquid Detergent 12 x 1L (Regular)', unit: 'Cartoon (ct)', rate: 26.0 },
  { sku: 'FDaily047', name: 'Delite Liquid Detergent 4 x 3L', unit: 'Cartoon (ct)', rate: 24.0 },
  { sku: 'FDaily048', name: 'Stiff on Starch Spray 24 x 567gr', unit: 'Cartoon (ct)', rate: 30.0 },
  { sku: 'Floyd 001', name: 'Four Fngers Bitter 180ml x 24', unit: '', rate: 6.0 },
  { sku: 'Floyd 004', name: 'Bong Fish Malta 24 x 180ml', unit: '', rate: 7.0 },
  { sku: 'Floyd 006', name: 'Delayman Ginger Vodka 24 x 180ml', unit: '', rate: 6.0 },
  { sku: 'Floyd 010', name: 'Partytime Time Vodka Mix 24 x 330ml', unit: '', rate: 10.0 },
  { sku: 'Floyd 011', name: 'Pastis De France 24 x 275ml', unit: '', rate: 7.5 },
  { sku: 'Floyd 012', name: 'Sobolo Energy Bitter 18% 24 x 250ml', unit: '', rate: 10.0 },
  { sku: 'Floyd 013', name: 'Pinapple Punch 24 x 200ml', unit: '', rate: 6.0 },
  { sku: 'FOU 002', name: 'Star Oil x10Lit', unit: 'Cartoon (ct)', rate: 17.0 },
  { sku: 'FOU 011', name: 'Princess Sardine 50 x 125gr', unit: 'Cartoon (ct)', rate: 45.0 },
  { sku: 'FOU 015', name: 'Softdrink (CAN) mixed Flavors 24 x330ml', unit: 'Cartoon (ct)', rate: 11.0 },
  { sku: 'FOU 021', name: 'White Super Wash Soap 40 x 150gr', unit: 'Cartoon (ct)', rate: 12.0 },
  { sku: 'FOU 022', name: 'White Super Wash Soap 24 x 275gr', unit: 'Cartoon (ct)', rate: 13.0 },
  { sku: 'FOU 023', name: 'White Super Wash Soap 9 x 900gr', unit: 'Cartoon (ct)', rate: 16.0 },
  { sku: 'FOU 083', name: 'Golden Chips Assorted ( Cheese ,BBQ, Hot, Ketchup ) 24', unit: '', rate: 6.0 },
  { sku: 'Ham 011', name: 'Wow Powder Detergent 1 x 11kg', unit: '', rate: 18.5 },
  { sku: 'JMF 004', name: 'Guardex Soap Asst 48 x 175gr', unit: 'Cartoon (ct)', rate: 26.0 },

  // Slice 2
  { sku: 'JOKER 001', name: 'Joker Shrimp 720 Tabl 10g', unit: '', rate: 15.0 },
  { sku: 'JOKER 005', name: 'Joker Tomato 240 Sts 12G', unit: '', rate: 7.0 },
  { sku: 'Kings 004', name: 'Sole Juice Assorted 8 x 1Lt', unit: 'Cartoon (ct)', rate: 14.0 },
  { sku: 'L000', name: 'Popmania Maxi Lolipop Raspberry (12Pack)', unit: 'Cartoon (ct)', rate: 25.0 },
  { sku: 'L001', name: 'FreeGells Xtra Strong (Black) 36pk x 12pcs', unit: 'Park (pk)', rate: 1.42857 },
  { sku: 'L002', name: 'FreeGells Xtra Strong & Vit C Asst 24bags', unit: 'Park (pk)', rate: 1.25714 },
  { sku: 'L003.1', name: 'Freegells Red Mint With Cinamon .. 36Pack', unit: 'Park (pk)', rate: 0.57143 },
  { sku: 'L003.4', name: 'La Rose Blanche Spaghetti 24 x 500gr', unit: '', rate: 11.5 },
  { sku: 'L005.2', name: 'Buzzy Croc Jar Assorted Flavors 8 x 200', unit: 'each (ea)', rate: 3.27869 },
  { sku: 'LIB 002', name: 'Planet/American Cola Assorted Softdrink', unit: 'Cartoon (ct)', rate: 4.0 },
  { sku: 'LIB 005', name: 'Rush Energy Drink 12 x 350ml', unit: 'Cartoon (ct)', rate: 4.0 },
  { sku: 'Lib 008', name: 'RUN ENERGY DRINK 15 x 500ml', unit: '', rate: 5.75 },
  { sku: 'LOCAL 020.1', name: 'Foam Take away 1 x 100', unit: '', rate: 14.0 },
  { sku: 'M000', name: 'La Rose Blanche Macarouni (Cous Cous) 24', unit: 'Cartoon (ct)', rate: 21.5 },
  { sku: 'M001.0', name: 'La Rose Blanche Couscous (12 x 1Kg)', unit: 'Cartoon (ct)', rate: 21.5 },
  { sku: 'M003.5', name: 'Holland Horizon Milk Powder 6 x 2500gr', unit: 'Cartoon (ct)', rate: 110.0 },
  { sku: 'M003.6', name: 'Savana Cream Of Wheat 1x25Kg', unit: '', rate: 32.0 },
  { sku: 'M008', name: 'Savana Pasta Big Elbow 500gr x 20Packs', unit: 'Cartoon (ct)', rate: 15.0 },
  { sku: 'M008.2', name: 'Savana Pasta LUMACHE 500gr x 20Pack', unit: '', rate: 15.0 },
  { sku: 'M009.2', name: 'Savana Pasta Lumachi ( 5 x 5kg)', unit: 'Cartoon (ct)', rate: 30.0 },
  { sku: 'M009.3', name: 'Savana Pasta Big Elbow ( 5 x 5kg )', unit: 'Cartoon (ct)', rate: 30.0 },
  { sku: 'M010', name: 'La Rose Blanche Pasta (Escargot#2)..24 x 500gr', unit: 'Cartoon (ct)', rate: 17.0 },
  { sku: 'M012.4', name: 'La Rose Blanche Pasta (Coude #1 small Elbow)', unit: 'Cartoon (ct)', rate: 16.0 },
  { sku: 'M012.5', name: 'Larose Blanche Pasta (Mhammas) 24x500gr', unit: 'Cartoon (ct)', rate: 17.0 },
  { sku: 'M012.6', name: 'La Rose Blanche Pasta (Penne 24x500gr)', unit: 'Cartoon (ct)', rate: 16.0 },
  { sku: 'M012.7', name: 'La Rose Blanche (Lasagne )24 x 500gr', unit: 'Cartoon (ct)', rate: 31.0 },
  { sku: 'M014', name: 'Minimies Chin Chin 40gr x120pcs', unit: '', rate: 19.0 },
  { sku: 'Man 002', name: 'Delta Soap (1 x 60pcs)', unit: 'Cartoon (ct)', rate: 20.0 },
  { sku: 'Man 005', name: 'Pure Healing Beauty Soap 36 x 250gr', unit: 'Cartoon (ct)', rate: 19.0 },
  { sku: 'Man 009', name: 'Delta Soap 1 x 40pcs', unit: '', rate: 20.0 },
  { sku: 'Man008', name: 'Pop Bucket Detergent Powder 1 x 7kg', unit: 'Cartoon (ct)', rate: 12.0 },
  { sku: 'MI 002', name: 'Clor X 150ml x 50Pcs', unit: 'Cartoon (ct)', rate: 8.0 },
  { sku: 'MI 003', name: 'Bloom Soap 160gr x 60Ctn', unit: 'Cartoon (ct)', rate: 19.0 },
  { sku: 'MI 004', name: 'Bloom Soap 260gr x 40pcs', unit: 'Cartoon (ct)', rate: 19.0 },
  { sku: 'MI 009', name: 'Clor X 24 x 500ml', unit: 'Cartoon (ct)', rate: 13.0 },
  { sku: 'MI 010', name: 'Clor X 12 x 1000ml', unit: 'Cartoon (ct)', rate: 13.0 },
  { sku: 'MI 011', name: 'Clor X 4 x 4000ml', unit: 'Cartoon (ct)', rate: 13.5 },
  { sku: 'MI 013', name: 'Meditol Alcohol AloeVera 24 x 250ml', unit: '', rate: 11.0 },
  { sku: 'MI 015', name: 'Medittol Soap Bar 24 x 250gr', unit: '', rate: 12.0 },
  { sku: 'MI 015.4', name: 'Bloom Washing Soap Bucket (1 X 8Kg)', unit: '', rate: 15.5 },
  { sku: 'MI015.6', name: 'Meditol Alcohol Spray (24 x 250ml)', unit: '', rate: 11.0 },
  { sku: 'N001', name: 'Gitane Napkin 10 x 300', unit: 'Cartoon (ct)', rate: 16.0 },
  { sku: 'N004', name: 'Gitane Napkin 10 x 200', unit: 'Cartoon (ct)', rate: 12.0 },
  { sku: 'N004.5', name: 'Perla Tissue 8Packs x 4Pcs', unit: 'Cartoon (ct)', rate: 13.0 },
  { sku: 'N004.8', name: 'Perla Luncheon Napkin 100 Sheet x 30 x 1ply', unit: 'Cartoon (ct)', rate: 20.0 },
  { sku: 'N006', name: 'Perla Kitchen 6 x 2 Rolls x 240 Sheet x 30', unit: 'Cartoon (ct)', rate: 20.0 },
  { sku: 'N007', name: 'Perla Kitchen Rolls Jasmine 500gr x 6 x 2ply', unit: '', rate: 19.0 },
  { sku: 'Narpa 001', name: 'Narpa Burgal Wheat Yellow Fine 1 Kg x 12', unit: '', rate: 17.0 },
  { sku: 'Narpa 002', name: 'Narpa Bulgar (Yellow Coarse) 1Kg x 12', unit: '', rate: 19.0 },
  { sku: 'Narpa 004', name: 'Narpa Burgul Brown Coarse 1 Kg', unit: '', rate: 16.0 },
  { sku: 'Narpa 005', name: 'Narpa Popcorn 1Kg x 12', unit: '', rate: 20.0 },

  // Slice 3
  { sku: 'O011', name: 'Orinex Heavy Duty Aluminium Foil ..24 x 45cm', unit: 'Cartoon (ct)', rate: 53.0 },
  { sku: 'O012', name: 'Orinex Heavy Duty Aluminium Foil 24 x 30cm x 25Sqft', unit: '', rate: 34.0 },
  { sku: 'O015', name: 'Orinex Plastic Wrap 12 x 100 Sqft x 30cm', unit: '', rate: 25.0 },
  { sku: 'O016', name: 'Orinex Plastic Wrap 12 x 200 Sqft x30cm', unit: '', rate: 28.0 },
  { sku: 'ORC 001', name: 'The Hedgehog (Colombard ) White Wine ..6x750ml', unit: 'Cartoon (ct)', rate: 40.0 },
  { sku: 'ORC 008', name: 'The Hedgehog (Pinotage) Red Wine ..6 x 750ml', unit: 'Cartoon (ct)', rate: 40.0 },
  { sku: 'ORC 010', name: 'Omstaan (Savingon Blanc) White Wine ..6 x 750ml', unit: 'Cartoon (ct)', rate: 0.0 },
  { sku: 'ORC 012.5', name: 'ORC Sparkling Wine (Doux) 6x750ml', unit: '', rate: 40.0 },
  { sku: 'ORC 016', name: 'Delush (Natural Sweet Red Wine) ..12 X 750ml', unit: 'Cartoon (ct)', rate: 46.0 },
  { sku: 'ORC 017', name: 'Delush ( Natural Sweet White wine) ..12 x 750ml', unit: 'Cartoon (ct)', rate: 46.0 },
  { sku: 'ORC 018', name: 'Delush (Natural Sweet Rose) 12 x 750ml', unit: 'Cartoon (ct)', rate: 46.0 },
  { sku: 'ORC 019', name: 'Omstaan Cabernet Franc 6 x 750ml', unit: '', rate: 55.0 },
  { sku: 'ORC 020', name: 'The Hedgehog (Chenin Blanc) White Wine 6 x750ml', unit: '', rate: 40.0 },
  { sku: 'ORC 021', name: 'The Hedgehog (Noveau) 6 x 750ml White Wine', unit: '', rate: 40.0 },
  { sku: 'ORC 022', name: 'The Hedgehog Sauvignon Blanc 6 x 750ml White Wine', unit: '', rate: 40.0 },
  { sku: 'ORC 024', name: 'The Hedgehog Pinotage (ROSE) 6 X 750ml', unit: '', rate: 40.0 },
  { sku: 'ORC 025', name: 'The Hedgehog ( SHIRAZ) 6 X 750ml Red Wine', unit: '', rate: 40.0 },
  { sku: 'P009', name: 'MQ Popcorn 1x20kg', unit: 'Cartoon (ct)', rate: 18.5 },
  { sku: 'P010', name: 'American Nutberry 1 x 20Kg (Bucket)', unit: '', rate: 60.0 },
  { sku: 'P011', name: 'American Nuttynuts Butter 12x1Kg', unit: 'Cartoon (ct)', rate: 41.5 },
  { sku: 'P012', name: 'American Nuttynuts 12 x 710gr', unit: 'Cartoon (ct)', rate: 33.0 },
  { sku: 'P013', name: 'American Nuttynuts 12 x 510gr', unit: 'Cartoon (ct)', rate: 23.5 },
  { sku: 'P014', name: 'American Nuttynuts 4 x 2.5 Kg (Bucket)', unit: 'Cartoon (ct)', rate: 33.0 },
  { sku: 'P015', name: 'American Nutberry Peanut Butter 12x227gm', unit: '', rate: 14.0 },
  { sku: 'P015.1', name: 'American Nutberry 12x750ml (Bucket)', unit: 'Cartoon (ct)', rate: 30.0 },
  { sku: 'Perla 001', name: 'Perla Cling Film 6Pcs x 30cm x 1.5Kg', unit: 'Cartoon (ct)', rate: 18.0 },
  { sku: 'Pura001', name: 'Pura Fat Filled powder milk bag x 25kg', unit: 'Cartoon (ct)', rate: 127.0 },
  { sku: 'R000', name: 'Remia Margarine 6 x 450gr', unit: 'Cartoon (ct)', rate: 14.0 },
  { sku: 'R001', name: 'Remia Margarine 6x900gr', unit: 'Cartoon (ct)', rate: 23.0 },
  { sku: 'R002', name: 'Remia Vital 24 x 250gr', unit: 'Cartoon (ct)', rate: 29.0 },
  { sku: 'R003', name: 'Remia Vital 24 x 500gr', unit: 'Cartoon (ct)', rate: 39.0 },
  { sku: 'R003.1', name: 'Remia Vital Margarine 6 X 450ml', unit: '', rate: 13.0 },
  { sku: 'R005', name: 'Remia Mayonnaise (Lite)12 x 500ml', unit: 'Cartoon (ct)', rate: 21.0 },
  { sku: 'R006', name: 'Remia Tomato Ketchup Sticks ..200pcs x 18', unit: 'Cartoon (ct)', rate: 8.0 },
  { sku: 'R008', name: 'Rim Natural Mineral Water 12 x 1.5L', unit: 'Cartoon (ct)', rate: 14.0 },
  { sku: 'R009', name: 'Rim Natural Minieral Water 24 x 500ml', unit: 'Cartoon (ct)', rate: 13.5 },
  { sku: 'R009.5', name: 'Rim Natural Mineral Water (Baby Rim) .. 24 x', unit: 'Cartoon (ct)', rate: 9.0 },
  { sku: 'R009.6', name: 'Rim Sparkling Water Lemon/Regular 24x 250', unit: 'Cartoon (ct)', rate: 21.0 },
  { sku: 'R009.9', name: 'Rim Fruit (Sparkling Juice) 24 x 330ml', unit: '', rate: 30.0 },
  { sku: 'R013', name: 'Remia Mayonnaise 12 x 250ml', unit: 'Cartoon (ct)', rate: 8.0 },
  { sku: 'R013.1', name: 'Remia Mayonnaise 6 x 350ml', unit: '', rate: 13.0 },
  { sku: 'R014', name: 'Remia Mayonnaise (Light) 12 x 250ml', unit: 'Cartoon (ct)', rate: 11.0 },
  { sku: 'R014.1', name: 'Remia Mayo Black Truffle 6 X 220ml', unit: 'Cartoon (ct)', rate: 14.0 },
  { sku: 'R016', name: 'Remia Salad Dressing (Garlic) 12 x250ml', unit: 'Cartoon (ct)', rate: 21.5 },
  { sku: 'R018', name: 'Remia Salad Dressing ( 1000 Island ) ..12 x 250ml', unit: 'Cartoon (ct)', rate: 21.5 },
  { sku: 'R019', name: 'Remia Dressing ( Blue Cheese) ..12 x 250 ml', unit: 'Cartoon (ct)', rate: 21.5 },
  { sku: 'R020', name: 'Remia Salad Dressing (Italian) 12 x 250ml', unit: 'Cartoon (ct)', rate: 21.5 },
  { sku: 'R021', name: 'Remia Salad Dressing (French) ..12 x 250ml', unit: 'Cartoon (ct)', rate: 21.5 },
  { sku: 'R022', name: 'Remia Dressing (Salad Cream) 12 x250ml', unit: 'Cartoon (ct)', rate: 21.5 },
  { sku: 'R023', name: 'Remia Dressing ( Caesar ) 12 x 250ml', unit: 'Cartoon (ct)', rate: 21.5 },
  { sku: 'R023.3', name: 'Remia Honey Mustard Dressing 8 x 250ml', unit: 'Cartoon (ct)', rate: 12.0 },
  { sku: 'R025', name: 'Remia Fine Herbs 6 x 450ml', unit: 'Cartoon (ct)', rate: 19.0 },
  { sku: 'R027', name: 'Remia Salad Dressing Italian 6 x 450ml', unit: 'Cartoon (ct)', rate: 17.0 },
  { sku: 'R028', name: 'Remia Salad Dressing Caesar 6 x 450ml', unit: 'Cartoon (ct)', rate: 19.0 },

  // Slice 4
  { sku: 'R029', name: 'Remia Salad Dressing Garlic 6 x 450ml', unit: 'Cartoon (ct)', rate: 19.0 },
  { sku: 'R032', name: 'Remia Dijon Mustard 12 x 370gr', unit: 'Cartoon (ct)', rate: 20.0 },
  { sku: 'R035.2', name: 'Remia BBQ Hot Chili 6 X 450ML', unit: 'Cartoon (ct)', rate: 16.0 },
  { sku: 'S003', name: 'Savana Spaghetti 500gr x 20Pcs', unit: 'Cartoon (ct)', rate: 11.5 },
  { sku: 'Safco001', name: 'St-Baking Paper Sheets 40 X 60cm , 1 x 500 (STBK002L)', unit: '', rate: 37.0 },
  { sku: 'Safco004.1', name: 'ST-Cake Cup Brown 11.5cm 16 x 1000', unit: 'Cartoon (ct)', rate: 75.0 },
  { sku: 'Safco009.1', name: 'ST - Napkin 23 x 23cm White 40 x 50(STTP001)', unit: '', rate: 25.0 },
  { sku: 'Safco009.2', name: 'ST-Napkin 30 x 30cm 1ply White 40 x 100..(STTP003)', unit: '', rate: 30.0 },
  { sku: 'Safco020', name: 'ST-Sauce Container 1OZ w/Hinged LID ..20', unit: 'Cartoon (ct)', rate: 55.0 },
  { sku: 'Safco020.2', name: 'ST-Sauce Container 3OZ w/Hinged LID ..12 x 50 (STPL17', unit: '', rate: 65.0 },
  { sku: 'Safco026', name: 'ST -OXO BIO-Clear Garbage Bags 1 x 15 ..95 x 115cm', unit: '', rate: 75.0 },
  { sku: 'Safco030', name: 'ST - Tidy Bags 71 x 58cm (Green)..24 x 15 (STBG056)', unit: '', rate: 30.0 },
  { sku: 'Safco030.1', name: 'ST - Tidy Bags 71 x 58cm (White)..24 x 30 (STBG057)', unit: '', rate: 30.0 },
  { sku: 'Safco031', name: 'ST -Oxo Bio Garbage Bags 80 x 70 (Black)..(STBG058)', unit: '', rate: 28.0 },
  { sku: 'Safco033', name: 'Aluminum Cont Rect 1135/1120 1 x 400..22x16.7x3.8cm', unit: '', rate: 50.0 },
  { sku: 'Safco037', name: 'Aluminum Con Rect 83190 1 x 250..31.5x21.5x3.8cm', unit: '', rate: 70.0 },
  { sku: 'Safco055', name: 'ST - MW Black Knife 40 x 50..(STPL070)', unit: '', rate: 50.0 },
  { sku: 'Safco059', name: 'ST - LD Clear Plastic Knife- 40 x 50..(STPL113)', unit: '', rate: 32.0 },
  { sku: 'Safco060', name: 'Cristal Clear Pet Cups 12oz (92Dia)..WITH LID', unit: 'Cartoon (ct)', rate: 60.0 },
  { sku: 'Safco065', name: 'Bendy Blue Stripe Straw 6 x 197mm ..25 x 100 (STPP097B)', unit: '', rate: 38.0 },
  { sku: 'Safco066', name: 'Bendy Pink Strip Straw 6 x 197mm..25 x 100 (STPP096B)', unit: '', rate: 38.0 },
  { sku: 'Safco073', name: 'ST-Airline Cup Colored 25 x 20 STPL121C', unit: '', rate: 40.0 },
  { sku: 'Safco074', name: 'Paper Cup 4oz 20 x 50 (STPP002)', unit: 'Cartoon (ct)', rate: 45.0 },
  { sku: 'Safco103', name: 'ST-PE Gloves Clear 100 x 100 (DISPO2328)', unit: '', rate: 32.0 },
  { sku: 'Safco105', name: 'Souffle Cup Trans PP 2OZ w/LID 1 x 2000..(DISPO2177)', unit: '', rate: 60.0 },
  { sku: 'Safco108', name: 'Black Souffle Cup 1OZ 20 x 100..(DISPO2572 / DISPO2573)', unit: '', rate: 54.0 },
  { sku: 'Safco109', name: 'Black Souffle Cup PP 2OZ w/LID 15 x 100..(STPL002B)', unit: '', rate: 60.0 },
  { sku: 'SAL 017.1', name: 'ICE CREAM CUPS 20 PK X 50 PCS', unit: 'Cartoon (ct)', rate: 100.0 },
  { sku: 'Solo 004', name: 'White Bubbles Toilet Roll 2 x 3Ply x 40Pcs', unit: 'Cartoon (ct)', rate: 15.0 },
  { sku: 'Solo 006', name: 'White Bubbles Toilet 8 Rolls 3Ply x32', unit: '', rate: 13.5 },
  { sku: 'Solo 007', name: 'White Compressed Toilet 2 Rolls 3Ply x 40', unit: 'Cartoon (ct)', rate: 15.5 },
  { sku: 'Solo 014', name: 'More Kitchen Towel 2 Rolls x 2Ply x 24', unit: 'Cartoon (ct)', rate: 12.0 },
  { sku: 'SWAT 002', name: 'Magico Soap 60 x 175gr', unit: '', rate: 19.0 },
  { sku: 'V000', name: 'Vicco Malt 24 x 330ml', unit: 'Cartoon (ct)', rate: 18.0 },
  { sku: 'V001', name: 'Vicco Malt (24x500ml)', unit: 'Cartoon (ct)', rate: 23.0 },
  { sku: 'V003', name: 'Voila Margrain Sachets 60 x 200gr', unit: '', rate: 26.0 },
  { sku: 'Zeina 001', name: 'Zeina Trio Facial Tissue 18 x 700ply', unit: '', rate: 21.0 },
  { sku: 'Zeina 002', name: 'Zeina Classic 18 Bag x 480 Ply', unit: 'Cartoon (ct)', rate: 18.0 },
  { sku: 'Zeina 003', name: 'Zeina Classic Strawberry 18 Bag x 500 Ply', unit: 'Cartoon (ct)', rate: 18.0 },
  { sku: 'Zeina 004', name: 'Zeina Classic Peach 18 Bag X 500 Ply', unit: 'Cartoon (ct)', rate: 18.0 },
  { sku: 'Zeina 005', name: 'Zeina Classic Oud 18 Bag x 500 Ply', unit: 'Cartoon (ct)', rate: 18.0 },
  { sku: 'Zeina 006', name: 'Zeina Toliet Trio x36 ( 6 Rolls(5+1) x 6 Bags)', unit: 'Cartoon (ct)', rate: 19.0 },
  { sku: 'Zeina 007', name: 'Zeina Kitchen Comp x 24 (2 Rolls x 12 Bags)', unit: 'Cartoon (ct)', rate: 20.0 },
  { sku: 'Zeina 008', name: 'Zeina Pro Jumbo Roll XL (6Rolls)', unit: 'Cartoon (ct)', rate: 20.0 },
  { sku: 'Zeina 009', name: 'Zeina Pro Jumbo Roll XXL (6Rolls)', unit: 'Cartoon (ct)', rate: 23.0 },
  { sku: 'Zeina 010', name: 'Zeina Multi purpose hand towel 18 Bags x 3', unit: 'Cartoon (ct)', rate: 25.0 },
  { sku: 'Zeina 011', name: 'Zeina Toliet Comp ( 2 Rolls x 18 Bags)', unit: 'Cartoon (ct)', rate: 13.5 },
];

export function inferBrand(sku: string, name: string): string {
  const n = name.toLowerCase();
  const s = sku.toLowerCase();
  if (n.startsWith('rim ') || s.startsWith('r008') || s.startsWith('r009')) return 'Rim';
  if (n.startsWith('remia')) return 'Remia';
  if (n.startsWith('perla')) return 'Perla';
  if (n.startsWith('obst')) return 'Obst';
  if (n.startsWith('exeter')) return 'Exeter';
  if (n.startsWith('vicco')) return 'Vicco Malt';
  if (n.startsWith('popmania') || n.startsWith('pop bucket')) return 'Pop';
  if (n.includes('ce-lina salt')) return 'Saline';
  if (n.startsWith('zeina')) return 'Zeina';
  if (s.startsWith('safco')) return 'Safco';
  if (s.startsWith('orc')) return 'ORC';
  if (n.startsWith('la rose') || n.startsWith('larose')) return 'La Rose Blanche';
  if (n.startsWith('savana')) return 'Savana';
  if (n.startsWith('kingtox')) return 'Kingtox';
  if (n.startsWith('freshly')) return 'Freshly';
  if (n.startsWith('american nut')) return 'American Nut';
  if (n.startsWith('orinex')) return 'Orinex';
  if (n.startsWith('clora') || n.startsWith('clor x')) return 'Clora';
  if (n.startsWith('narpa')) return 'Narpa';
  if (s.startsWith('solo') || n.startsWith('solo ')) return 'Solo';
  if (s.startsWith('floyd')) return 'Floyd';
  return 'Other';
}

function skuToId(sku: string): string {
  return `cat_${sku.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
}

export const DEFAULT_CATALOG_PRODUCTS: Product[] = RAW_CATALOG.map((entry) => ({
  id: skuToId(entry.sku),
  ownerId: 'catalog',
  name: entry.name,
  brand: inferBrand(entry.sku, entry.name),
  sku: entry.sku,
  unit: entry.unit,
  rate: entry.rate,
}));
