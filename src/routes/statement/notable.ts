export interface NotableSignatory {
	name: string
	country: string
	/** What makes them notable, e.g. a prize and its year. */
	distinction: string
	/** Where they work; may be empty. */
	affiliation?: string
}

/** Prominent signatories, shown with the signatories on /statement. Add new names here. */
export const notableSignatories: NotableSignatory[] = [
	{
		name: 'Prof. Peter Scholze',
		country: 'Germany',
		distinction: 'Fields Medal 2018',
		affiliation: 'University of Bonn; Director at the Max Planck Institute for Mathematics'
	},
	{
		name: 'Prof. Sir Timothy Gowers',
		country: 'United Kingdom',
		distinction: 'Fields Medal 1998',
		affiliation: 'Collège de France; University of Cambridge'
	},
	{
		name: 'Prof. Vladimir Drinfeld',
		country: 'United States',
		distinction: 'Fields Medal 1990',
		affiliation: 'Harry Pratt Judson Distinguished Service Professor, University of Chicago'
	},
	{
		name: 'Prof. Cédric Villani',
		country: 'France',
		distinction: 'Fields Medal 2010'
	},
	{
		name: 'Prof. Martin Hairer',
		country: 'Switzerland',
		distinction: 'Fields Medal 2014',
		affiliation: 'EPFL; Imperial College London'
	},
	{
		name: 'Nicola Spaldin',
		country: 'Switzerland',
		distinction: 'Vice President, Scientific Council of the European Research Council'
	},
	{
		name: 'Prof. Jacob Tsimerman',
		country: 'Canada',
		distinction: 'Fields Medal 2026',
		affiliation: 'University of Toronto'
	}
]
