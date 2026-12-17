export function getRandomMainImage(idx: any = undefined) {
    const imageList: string[] = [
        'https://www.artic.edu/iiif/2/020a1c1d-f108-9684-aa57-11fc1d41102f/full/1686,/0/default.jpg',
        'https://www.artic.edu/iiif/2/cc8c005c-1a21-13dd-9a40-795e43c4c5c5/full/843,/0/default.jpg',
        'https://www.artic.edu/iiif/2/a8ec2022-4d52-9ee1-18a9-d7bc35e45b41/full/1686,/0/default.jpg',
        'https://www.artic.edu/iiif/2/ea81dbe1-8f50-896e-81f6-253fe24cf5f7/full/843,/0/default.jpg',



    ];
    if (undefined == idx) {
        idx = Math.floor(Math.random() * imageList.length);
    }
    else {
        idx = idx % imageList.length;
    }
    return imageList[idx];
}

export function getRandomUserImage(idx: any = undefined) {
    const imageList: string[] = [
        'https://louispoulsen-bwgkd4hcfaf0grd6.a01.azurefd.net/images/catalog-images/30610_30610_PH-5-All-Black-BWire-23-2-5-90293.png?height=1200&width=1200&mode=crop&format=webp&quality=90&lossless=false',
        'https://louispoulsen-bwgkd4hcfaf0grd6.a01.azurefd.net/images/catalog-images/60065_60065_PH-Artichoke-480-Pendant-White-Pale-Rose-Brass.png?height=800&width=800&mode=crop&format=webp&quality=90&lossless=false',
        'https://louispoulsen-bwgkd4hcfaf0grd6.a01.azurefd.net/images/catalog-images/62860_62860_LP-Fendi-EU-PH%202-1-Table-ON-12970.png?height=800&width=800&mode=crop&format=webp&quality=90&lossless=false',

        'https://www.hermanmiller.com/content/dam/hmicom/page_assets/products/aeron_chair/202106/th_prd_aeron_chair_office_chairs_hv.jpg.rendition.1152.1152.jpg',






    ];
    if (undefined == idx) {
        const random = Math.random();
        idx = Math.floor(random * imageList.length);
    }
    else {
        idx = idx % imageList.length;
    }
    return imageList[idx];
}