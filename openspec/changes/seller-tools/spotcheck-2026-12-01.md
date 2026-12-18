# Free writer model spot-check (2026-12-01)

Same harness (generateListingText), 10 products (6 en, 4 hi), paid model vs free model. Raw output below.

- gpt-4.1-nano (planned) is retired: every call returned 404 'model has been deprecated'.
- gpt-5-nano / gpt-5-mini reject the harness's temperature 0.7, so they can't run the harness unchanged.
- Chosen: gpt-4o-mini ($0.15 / $0.60 per 1M tokens) - 20/20 calls succeeded, ~4-6 s each.
- English: comparable to gpt-4.1-mini; slightly more marketing fluff, one invented claim ("soft" silk saree).
- Hindi: mixed; occasional script glitch ("गenuine"). The PAID gpt-4.1-mini ignored Hindi mode entirely (English output) - existing paid-flow issue, outside this change.

```

### Cotton kurti for women [en] gpt-4.1-mini (4999ms)
TITLE: Cotton Kurti for Women with Block Print Design
DESC: Pure cotton kurti for women available in sizes M to XXL with traditional block print detailing.
BULLETS: Made from pure cotton for breathable comfort | Available in sizes M to XXL to suit various fits | Features attractive block print design | Easy to wear and maintain natural fabric
KW: cotton kurti for women, block print kurti, pure cotton kurti, women's cotton kurti, kurti in cotton fabric, cotton kurti sizes M to XXL, block printed kurti, ladies cotton kurti

### Cotton kurti for women [en] gpt-4o-mini (4109ms)
TITLE: Cotton kurti for women - Pure cotton block print
DESC: Discover pure cotton kurti for women with elegant block print. Available in sizes M to XXL for a comfortable fit.
BULLETS: Made from pure cotton for ultimate comfort and breathability | Stylish block print design adds a unique touch to your wardrobe | Available in sizes M to XXL to suit different body types | Easy to care for, perfect for everyday wear
KW: cotton kurti, women's kurti, block print kurti, stylish ethnic wear, pure cotton clothing, kurti for women, women's fashion

### Gold-tone jhumka earrings [en] gpt-4.1-mini (6123ms)
TITLE: Gold-tone Jhumka Earrings with Sky-Blue Beads Lightweight
DESC: Lightweight gold-tone jhumka earrings with oxidised finish and sky-blue beads for elegant traditional wear.
BULLETS: Elegant oxidised gold finish enhances traditional look | Lightweight design ensures comfortable all-day wear | Decorative sky-blue beads add a vibrant touch | Perfect accessory for ethnic occasions and daily use
KW: gold tone jhumka earrings, oxidised jhumka earrings, lightweight jhumkas, sky blue bead earrings, traditional jhumka, ethnic earrings, jhumka earrings for women, झुमका ईयररिंग्स

### Gold-tone jhumka earrings [en] gpt-4o-mini (4741ms)
TITLE: Gold-tone jhumka earrings with sky-blue beads
DESC: Stylish gold-tone jhumka earrings featuring sky-blue beads and an oxidised finish, perfect for any occasion.
BULLETS: Lightweight design for comfortable wear throughout the day | Oxidised gold finish adds a vintage touch to your look | Beautiful sky-blue beads enhance the overall elegance | Ideal for casual or festive occasions
KW: gold-tone jhumka earrings, oxidised jhumka, sky-blue bead earrings, jhumka earrings online, lightweight earrings, traditional Indian earrings

### Men's brown printed sweatshirt [en] gpt-4.1-mini (4064ms)
TITLE: Men's Brown Printed Sweatshirt Cotton Fleece Regular Fit
DESC: Men's brown printed sweatshirt made of cotton fleece with a regular fit and back print detail for comfortable style.
BULLETS: Soft cotton fleece fabric for warmth and comfort | Regular fit ensures easy, relaxed wear | Unique back print adds stylish detail | Easy to pair with casual outfits
KW: men's sweatshirt, brown printed sweatshirt, cotton fleece sweatshirt, regular fit sweatshirt, men's winter wear, printed sweatshirts for men, casual men's top, पुरुषों का स्वेटशर्ट

### Men's brown printed sweatshirt [en] gpt-4o-mini (5440ms)
TITLE: Men's brown printed sweatshirt - Cotton fleece
DESC: Shop Men's brown printed sweatshirt made from soft cotton fleece with a stylish back print and regular fit for comfortable wear.
BULLETS: Stylish back print adds a unique touch to your outfit | Made from soft and comfortable cotton fleece fabric | Regular fit ensures easy movement and comfort | Perfect for casual wear in any season
KW: men's sweatshirt, brown sweatshirt, printed sweatshirt, cotton fleece, casual wear, comfortable clothing, पुरुषों का स्वेटशर्ट

### Teal school backpack [en] gpt-4.1-mini (4618ms)
TITLE: Teal school backpack 30L with padded laptop sleeve
DESC: Teal school backpack with 30L capacity, padded laptop sleeve, and 2 side bottle pockets for organized carrying.
BULLETS: 30L capacity ideal for carrying school supplies and books | Padded laptop sleeve provides protection for your device | Two side bottle pockets for easy access to water bottles | Durable design suitable for daily school use
KW: teal school backpack, school backpack 30L, padded laptop sleeve backpack, backpack with bottle pockets, student backpack, teal backpack for school, स्कूल बैग, laptop backpack for students

### Teal school backpack [en] gpt-4o-mini (4752ms)
TITLE: Teal school backpack with padded laptop sleeve
DESC: Discover a teal school backpack featuring a padded laptop sleeve and convenient side bottle pockets. Ideal for students and daily use.
BULLETS: Spacious 30L capacity to carry all your essentials | Padded laptop sleeve provides extra protection for your device | Includes 2 side bottle pockets for hydration on the go | Designed for daily use, perfect for school or travel
KW: school backpack, teal backpack, laptop backpack, student bag, 30L backpack, बैकपैक, पैडेड लैपटॉप स्लीव

### Stainless steel water bottle [en] gpt-4.1-mini (4606ms)
TITLE: Stainless steel water bottle 1 litre leak-proof lid
DESC: 1 litre stainless steel water bottle with leak-proof lid keeps water cold for 24 hours, perfect for daily hydration.
BULLETS: Keeps water cold for up to 24 hours for long-lasting refreshment | 1 litre capacity suitable for daily hydration needs | Equipped with a leak-proof lid to prevent spills | Made from durable stainless steel material
KW: stainless steel water bottle, 1 litre water bottle, leak-proof bottle, cold water bottle, durable water bottle, water bottle for office, water bottle for gym, स्टेनलेस स्टील पानी की बोतल

### Stainless steel water bottle [en] gpt-4o-mini (4819ms)
TITLE: Stainless steel water bottle - 1 litre leak-proof design
DESC: Durable stainless steel water bottle keeps drinks cold for 24 hours with a leak-proof lid. Perfect for on-the-go hydration.
BULLETS: Keeps drinks cold for 24 hours, perfect for outdoor activities | 1 litre capacity for ample hydration throughout the day | Leak-proof lid ensures no spills in your bag | Made from durable stainless steel for long-lasting use
KW: stainless steel water bottle, 1 litre water bottle, leak-proof bottle, cold water bottle, durable water bottle, बोतल, पानी की बोतल

### Wireless earbuds [en] gpt-4.1-mini (5179ms)
TITLE: Wireless earbuds with Bluetooth 5.3 and 30 hour battery
DESC: Wireless earbuds featuring Bluetooth 5.3, touch controls, and 30 hour battery life with charging case.
BULLETS: Enjoy stable wireless connection with Bluetooth 5.3 technology | Extended listening time with 30 hour battery life including the case | Easy operation using intuitive touch controls | Compact design with portable charging case for on-the-go use
KW: wireless earbuds, Bluetooth 5.3 earbuds, touch control earbuds, earbuds with long battery life, wireless earphones, ब्लूटूथ इयरबड, wireless earphones with charging case, earbuds for music

### Wireless earbuds [en] gpt-4o-mini (4421ms)
TITLE: Wireless earbuds with Bluetooth 5.3 and 30 hour battery
DESC: Experience superior sound with wireless earbuds featuring Bluetooth 5.3 and 30 hours of battery life. Touch controls for easy operation.
BULLETS: Enjoy uninterrupted music with a 30-hour battery life using the case | Connect seamlessly with Bluetooth 5.3 for enhanced audio quality | Control your music effortlessly with touch controls | No specific sizes or colors available, designed for convenience
KW: wireless earbuds, Bluetooth earbuds, 30 hour battery, touch control earbuds, earbuds for music, इयरबड्स, ब्लूटूथ इयरबड्स

### Silk saree [hi] gpt-4.1-mini (4605ms)
TITLE: Banarasi Silk Saree with Zari Border and Blouse Piece
DESC: Banarasi silk saree featuring elegant zari border, includes matching blouse piece for complete traditional look.
BULLETS: Banarasi silk fabric offers rich texture and traditional appeal | Includes zari border enhancing the saree's elegance | Comes with a matching blouse piece for coordinated styling | Care as per silk fabric recommendations to maintain quality
KW: banarasi silk saree, silk saree with zari border, banarasi saree blouse piece, traditional silk saree, silk saree online, बनारसी सिल्क साड़ी, साड़ी ब्लाउज के साथ

### Silk saree [hi] gpt-4o-mini (5630ms)
TITLE: Silk saree with zari border - Banarasi silk elegance
DESC: Buy a beautiful banarasi silk saree with a zari border, complete with a blouse piece. Perfect for special occasions.
BULLETS: Elegant banarasi silk adds a touch of luxury | Soft and comfortable fabric for all-day wear | Includes a stylish zari border for a classic look | Comes with a matching blouse piece for convenience
KW: सिल्क साड़ी, बनारसी साड़ी, ज़री बॉर्डर, पार्टी वियर, भारतीय परिधान, महिलाओं की साड़ी

### Kids cotton t-shirt [hi] gpt-4.1-mini (4928ms)
TITLE: Kids cotton t-shirt 100% cotton cartoon print for ages 2-8
DESC: Comfortable 100% cotton kids t-shirt with cartoon print, perfect for ages 2-8. Soft fabric ideal for daily wear.
BULLETS: Made of 100% cotton for soft and breathable comfort | Suitable for children aged 2 to 8 years | Features a fun cartoon print to appeal to kids | Easy to wear and comfortable for everyday use
KW: kids cotton t-shirt, 100% cotton tshirt for kids, cartoon print t-shirt, बच्चों की कॉटन टीशर्ट, t-shirt for kids age 2-8, किड्स टीशर्ट कार्टून प्रिंट

### Kids cotton t-shirt [hi] gpt-4o-mini (5193ms)
TITLE: Kids cotton t-shirt - Comfortable and Stylish
DESC: 100% cotton kids t-shirt with cartoon print for ages 2-8. Soft and breathable fabric for all-day comfort.
BULLETS: 100% cotton material ensures comfort and breathability for kids | Cartoon print design appeals to young children, making it fun to wear | Suitable for ages 2-8, perfect for growing kids | Easy to care for and maintain, ensuring long-lasting use
KW: kids t-shirt, बच्चों की टी-शर्ट, cotton t-shirt for kids, कार्टून प्रिंट, अवस्था 2-8 साल, सॉफ्ट कपड़ा

### Ceramic coffee mug [hi] gpt-4.1-mini (5349ms)
TITLE: Ceramic coffee mug 350 ml microwave safe cup
DESC: Ceramic coffee mug with 350 ml capacity, microwave safe for easy heating of beverages.
BULLETS: 350 ml capacity ideal for a generous coffee serving | Microwave safe for convenient reheating | Made from durable ceramic material | Easy to clean and maintain
KW: ceramic coffee mug, coffee cup microwave safe, 350 ml coffee mug, सेरामिक कॉफी मग, माइक्रोवेव सेफ मग, कॉफी कप 350 मिली, durable coffee mug, microwave safe cup

### Ceramic coffee mug [hi] gpt-4o-mini (5572ms)
TITLE: Ceramic coffee mug - 350 ml microwave safe
DESC: Discover our 350 ml Ceramic coffee mug, perfect for enjoying your favorite beverages. Microwave safe for your convenience.
BULLETS: 350 ml की क्षमता, आपके पसंदीदा पेय के लिए आदर्श | माइक्रोवेव में सुरक्षित उपयोग के लिए डिज़ाइन किया गया | सामग्री: सिरेमिक, जो दीर्घकालिकता सुनिश्चित करता है | साफ़ करने में आसान और रोज़मर्रा के उपयोग के लिए उपयुक्त
KW: सिरेमिक कॉफी मग, 350 ml मग, माइक्रोवेव सुरक्षित, कॉफी मग ऑनलाइन, सिरेमिक मग खरीदें

### Leather wallet for men [hi] gpt-4.1-mini (4931ms)
TITLE: Leather wallet for men with RFID blocking and 8 card slots
DESC: Men's genuine leather wallet with 8 card slots and RFID blocking for secure and organized storage.
BULLETS: Keeps your cards safe with RFID blocking technology | Made from genuine leather for durability and style | Includes 8 card slots to organize your essentials | Compact design suitable for everyday use
KW: leather wallet for men, genuine leather wallet, men's wallet RFID blocking, wallet with 8 card slots, पुरुषों के लिए लेदर वॉलेट, RFID ब्लॉकिंग वॉलेट, कार्ड स्लॉट वॉलेट

### Leather wallet for men [hi] gpt-4o-mini (5487ms)
TITLE: Leather wallet for men - Genuine leather with RFID blocking
DESC: Explore our genuine leather wallet for men featuring RFID blocking and 8 card slots for secure storage.
BULLETS: गenuine leather से बना, जो दीर्घकालिक उपयोग के लिए उत्तम है। | 8 कार्ड स्लॉट्स, आपके सभी आवश्यक कार्ड्स के लिए पर्याप्त स्थान। | RFID blocking तकनीक, आपकी जानकारी की सुरक्षा के लिए। | बिना किसी आकार या रंग के विकल्प।
KW: leather wallet for men, genuine leather wallet, RFID blocking wallet, men's accessories, card holder, वॉलेट
```
