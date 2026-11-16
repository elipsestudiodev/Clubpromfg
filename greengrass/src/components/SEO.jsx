import { useEffect } from "react";
import { BASE_URL } from "../utils/api";

const SEO = ({
    slug,
    data,
    defaultTitle = "ClubPro MFG - Green Grass",
    defaultDescription = "ClubPro MFG Green Grass offers premium golf cart enclosures, covers, and accessories. Built for dealers and golf courses with unmatched durability and style."
}) => {
    useEffect(() => {
        const updateMetaTags = (seoData) => {
            if (!seoData) return;

            // Update Document Title
            document.title = seoData.seoTitle || defaultTitle;

            // Update Meta Description
            let metaDesc = document.querySelector('meta[name="description"]');
            if (!metaDesc) {
                metaDesc = document.createElement('meta');
                metaDesc.name = 'description';
                document.head.appendChild(metaDesc);
            }
            metaDesc.content = seoData.seoDescription || defaultDescription;

            // Update Meta Keywords
            let metaKeywords = document.querySelector('meta[name="keywords"]');
            if (!metaKeywords) {
                metaKeywords = document.createElement('meta');
                metaKeywords.name = 'keywords';
                document.head.appendChild(metaKeywords);
            }
            metaKeywords.content = seoData.seoKeywords || "";
        };

        if (data) {
            updateMetaTags(data);
        } else if (slug) {
            const fetchSeo = async () => {
                try {
                    const res = await fetch(`${BASE_URL}/seo/${slug}?website=greengrass`);
                    if (res.ok) {
                        const fetchedData = await res.json();
                        updateMetaTags(fetchedData);
                    }
                } catch (err) {
                    console.error(`SEO fetch failed for ${slug}`, err);
                }
            };
            fetchSeo();
        }
    }, [slug, data, defaultTitle, defaultDescription]);

    return null;
};

export default SEO;
