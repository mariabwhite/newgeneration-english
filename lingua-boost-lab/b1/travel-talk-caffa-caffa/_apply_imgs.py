import pathlib, sys
sys.stdout.reconfigure(encoding='utf-8')
p = pathlib.Path(__file__).parent / "index.html"
html = p.read_text(encoding='utf-8')

M = {
  # Coffee A1-A2
  "assets/img/coffee-espresso.png":   "https://cdn.budgetpixel.com/image-library/espresso-shot-pouring-into-cup-de7c4099-1280.jpg",
  "assets/img/coffee-americano.png":  "https://as2.ftcdn.net/v2/jpg/05/38/37/53/1000_F_538375332_06IbJscMAhJ8aTF5iIEGMIBxBDyvlJbb.jpg",
  "assets/img/coffee-cappuccino.png": "https://coffeegeek.com/wp-content/uploads/2024/03/drycapp5.jpg",
  "assets/img/coffee-latte.png":      "https://cdn11.bigcommerce.com/s-6h7ychjk4/content/latte-art-forming-leveling-angle-of-cup-cgtla.jpg",
  "assets/img/coffee-flat-white.png": "https://copenhagencoffeelab.com/cdn/shop/articles/84A8007_CDAFOR_HAMRMH_5f265f05-f33f-4f1a-8258-66e4c916ecb9.jpg?v=1789724611&width=3840",
  "assets/img/coffee-milk.png":       "https://c8.alamy.com/comp/2BER2PE/vegan-oatly-milk-drink-in-blue-vintage-glass-withthe-original-oatly-oat-drink-carton-behind-and-oats-strewn-around-with-black-background-editoral-use-2BER2PE.jpg",
  "assets/img/coffee-tea.png":        "https://as2.ftcdn.net/v2/jpg/17/30/93/31/1000_F_1730933129_sFf9IRNzN7dQQyNFuM3AsK3uMCYMVqY6.jpg",
  "assets/img/coffee-croissant.png":  "https://www.mollyjwilk.com/wp-content/uploads/2025/01/P2210100-scaled.jpg",
  "assets/img/coffee-cake.png":       "https://sallysbakingaddiction.com/wp-content/uploads/2013/04/triple-chocolate-cake-4.jpg",
  "assets/img/coffee-iced.png":       "https://cb.scene7.com/is/image/Crate/frame-coffee-ice-cubes-2?wid=800&qlt=70&op_sharpen=1",
  # Hobby A1-A2
  "assets/img/hobby-reading.png":  "https://images.pexels.com/photos/936133/pexels-photo-936133.jpeg?cs=srgb&dl=pexels-nappy-936133.jpg&fm=jpg",
  "assets/img/hobby-running.png":  "https://www.centralpark.com/downloads/9730/download/reservoir-runner-in-spring.jpg?cb=f410a0675b4a359b5743b4ad983e8e6b",
  "assets/img/hobby-cooking.png":  "https://www.helpguide.org/wp-content/uploads/2023/02/Cooking-at-Home.jpeg",
  "assets/img/hobby-music.png":    "https://domf5oio6qrcr.cloudfront.net/medialibrary/10244/GettyImages-1165258037.jpg",
  "assets/img/hobby-football.png": "https://media.istockphoto.com/id/2211210996/photo/soccer-player-playing-soccer-ball-on-sports-field.jpg?s=612x612&w=0&k=20&c=PzGe_oRm4jPiewiRB0WZDcZunKTPHzmgMdCqK3LmSJ8=",
  "assets/img/hobby-yoga.png":     "https://liforme.com/cdn/shop/articles/0000s_0050_Side_Plank_-_Vasisthasana_25_Liforme_X_You_Odette_UNRETOUCHED_0280f7f9-0243-40ab-9d01-b0d1ce7bc31e_1024x.jpg?v=1764853942",
  "assets/img/hobby-photo.png":    "https://upload.wikimedia.org/wikipedia/commons/e/e9/Photograph_of_a_Photographer.jpg",
  "assets/img/hobby-movies.png":   "https://thumbs.dreamstime.com/b/man-eating-popcorn-watching-movie-theater-mid-adult-cinema-48927295.jpg",
  "assets/img/hobby-games.png":    "https://i.pcmag.com/imagery/articles/03W5rddPYdbOO9ZACUPLQb7-23.fit_lim.size_1050x.jpg",
  "assets/img/hobby-drawing.png":  "https://i.pinimg.com/originals/a9/a5/49/a9a549de531b3f4f980962cca27d6c4d.jpg",
  # Travel A1-A2
  "assets/img/travel-airport.png":  "https://thumbs.dreamstime.com/b/traveling-luggage-airport-terminal-building-jet-plane-fly-flying-over-urban-scene-81373668.jpg",
  "assets/img/travel-hotel.png":    "https://media.istockphoto.com/id/1369030854/photo/3d-render-of-luxury-hotel-lobby-and-reception.jpg?s=612x612&w=0&k=20&c=obw_JfMCUfb26jO0JkYSiXOkc8Tli9vPsGmw3fLgjIc=",
  "assets/img/travel-passport.png": "https://upload.wikimedia.org/wikipedia/commons/f/f2/Passport_stamps_18-19.jpg",
  "assets/img/travel-map.png":      "https://thumbs.dreamstime.com/b/colorful-unfolded-paper-city-map-travel-planning-geographic-exploration-concept-destination-used-represents-guide-405901484.jpg",
  "assets/img/travel-suitcase.png": "https://www.allianztravelinsurance.com/v_1553708258466/media/travel/planning/pro-packing-tips.jpg",
  "assets/img/travel-holiday.png":  "https://saltyluxe.com/wp-content/uploads/2024/02/DJI_0846-scaled.jpg",
  "assets/img/travel-city.png":     "https://www.maxfosterphotography.com/images/640/Rise-and-Shine.jpg",
  "assets/img/travel-station.png":  "https://upload.wikimedia.org/wikipedia/commons/9/91/Yawkey_platform_2_%28cropped%29.JPG",
  "assets/img/travel-backpack.png": "https://outdoorgearlab.b-cdn.net/photos/34/17/463268_31406_XL.jpg",
  "assets/img/travel-trip.png":     "https://m.media-amazon.com/images/I/71Z-ibQYCEL._AC_UF350,350_QL80_.jpg",
  # Coffee B1-B2
  "assets/img/b-origin.png":     "https://roastedorigins.com/cdn/shop/files/mexico-single-origin-01.jpg?v=1786304276&width=540",
  "assets/img/b-roast.png":      "https://www.dailygrind.com/wp-content/uploads/2018/11/darkroastdecaf.jpg",
  "assets/img/b-acidity.png":    "https://cdn.shopify.com/s/files/1/0049/7644/3503/files/SEOon_bright-fruity-coffee-notes.png?v=1785435662",
  "assets/img/b-body.png":       "https://www.alphafoodie.com/wp-content/uploads/2022/03/Coffee-Syrup-Main1.jpeg",
  "assets/img/b-notes.png":      "https://roguewavecoffee.ca/cdn/shop/articles/How_to_read_a_Rogue_Wave_coffee_bag_label.jpg?v=1636125648&width=1920",
  "assets/img/b-crema.png":      "https://thumbs.dreamstime.com/b/closeup-top-view-hot-espresso-foam-background-rich-brown-coffee-crema-texture-small-bubbles-swirls-white-cup-close-473097066.jpg",
  "assets/img/b-pourover.png":   "https://assets.wsimgs.com/wsimgs/ab/images/dp/wcm/202641/0007/hario-v60-coffee-pour-over-coffee-maker-kit-1-o.jpg",
  "assets/img/b-cold.png":       "https://static.vecteezy.com/system/resources/previews/075/030/728/non_2x/refreshing-cold-brew-coffee-bottle-chilled-in-ice-bucket-outdoors-photo.jpg",
  "assets/img/b-extraction.png": "https://media.istockphoto.com/id/1097413736/photo/pulling-a-shot-of-espresso-on-a-naked-portafilter.jpg?s=612x612&w=0&k=20&c=zPdnPUfM3tkCVlpj5c3XOTaAQL2YpKsh8aFpwoxiErM=",
  "assets/img/b-finish.png":     "https://images.squarespace-cdn.com/content/v1/587af1d4db29d69a1a226b95/1652128827287-ML1L1QEI0W32Y8GMD9FI/EC460277-29FD-4126-8D01-E6DC6B9C82BC_1_105_c.jpeg?format=1500w",
  # Hobby B1-B2
  "assets/img/b-hb-reading.png": "https://mpd-biblio-covers.imgix.net/9781250141057.jpg",
  "assets/img/b-hb-run.png":     "https://cdn.runrepeat.com/storage/gallery/buying_guide_primary/427/427-best-running-shoes-for-beginners-001-16144943-main.jpg",
  "assets/img/b-hb-yoga.png":    "https://hips.hearstapps.com/hmg-prod/images/young-woman-performing-lunges-with-dumbbells-in-gym-royalty-free-image-1751484389.pjpeg?crop=0.670xw:1.00xh;0.197xw,0&resize=1120:*",
  "assets/img/b-hb-cook.png":    "https://thumbs.dreamstime.com/b/smiling-caucasian-male-chef-preparing-fresh-ingredients-cutting-vegetables-home-kitchen-counter-demonstrating-healthy-486038902.jpg",
  "assets/img/b-hb-music.png":   "https://media.istockphoto.com/id/1467554666/photo/practice-playing-the-acoustic-guitar-hands-playing-guitar-and-picking-chords.jpg?s=612x612&w=is&k=20&c=uG5NSlrz8SYL7PRxQZnzkCeNtYTl05TLYnE1ySj8GiI=",
  "assets/img/b-hb-photo.png":   "https://images.squarespace-cdn.com/content/v1/634da3dec70b8623f79b68f8/1751582023252-9HDUW74W295M9GMAL7N4/99911316-12309.JPG/",
  "assets/img/b-hb-chess.png":   "https://assetsio.gnwcdn.com/chess-playing-hand.jpeg?width=1600&height=900&fit=crop&quality=100&format=png&enable=upscale&auto=webp",
  "assets/img/b-hb-draw.png":    "https://images.stockcake.com/public/2/7/7/27752dd6-c842-4a68-9a21-26739a96f0a2_medium/abandoned-artist-studio-stockcake.jpg",
  "assets/img/b-hb-unwind.png":  "https://images.pexels.com/photos/36419031/pexels-photo-36419031/free-photo-of-cozy-tea-and-candlelit-evening-reading-setup.jpeg?auto=compress&w=1260&h=750&dpr=1",
  "assets/img/b-hb-flow.png":    "https://i.ytimg.com/vi/-1_7NqAQYm4/sddefault.jpg",
  # Travel B1-B2
  "assets/img/b-tr-off.png":         "https://slowcamino.com/wp-content/uploads/2021/09/P8054174.jpg",
  "assets/img/b-tr-touristtrap.png": "https://rootedstorytelling.com/wp-content/uploads/2020/02/alicia-steels-PA2rnR4pF9A-unsplash-scaled-1.jpg",
  "assets/img/b-tr-gem.png":         "https://images.pexels.com/photos/31494202/pexels-photo-31494202/free-photo-of-charming-european-alley-with-outdoor-cafe.png",
  "assets/img/b-tr-layover.png":     "https://thumbs.dreamstime.com/b/airport-waiting-area-showcases-rows-seats-facing-expansive-windows-offering-view-plane-taking-off-highlights-395184004.jpg",
  "assets/img/b-tr-jet.png":         "https://wwwnc.cdc.gov/travel/images/man-sleeping-airport.jpg",
  "assets/img/b-tr-pack.png":        "https://miro.medium.com/v2/resize:fit:2000/1*cZlEbzjg1_AiYAl_PpIhtg.jpeg",
  "assets/img/b-tr-local.png":       "https://static.independent.co.uk/s3fs-public/thumbnails/image/2020/04/22/11/istock-1180723358.jpg",
  "assets/img/b-tr-vibe.png":        "https://c8.alamy.com/comp/3AK6YHX/a-quiet-colorful-backstreet-calada-do-carmo-in-bairro-alto-lisbon-portugal-with-historic-buildings-and-a-cobblestone-path-capturing-the-serene-3AK6YHX.jpg",
  "assets/img/b-tr-mishap.png":      "https://hips.hearstapps.com/hmg-prod/images/lost-luggage-65ba3fbb0d267.jpg?crop=0.889xw:1.00xh;0.0641xw,0&resize=768:*",
  "assets/img/b-tr-lifetime.png":    "https://periodicadventures.com/wp-content/uploads/2021/11/epic-bucket-list-for-travel-with-200-ideas-1-569x1024.jpg",
}

changed = 0
missed = []
for old, new in M.items():
    n = html.count(old)
    if n:
        html = html.replace(old, new)
        changed += n
    else:
        missed.append(old)

p.write_text(html, encoding='utf-8')
print(f"Replaced {changed} src references across {len(M)} mappings.")
if missed:
    print("NOT FOUND:")
    for m in missed:
        print("  " + m)
